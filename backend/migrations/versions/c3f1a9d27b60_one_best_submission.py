"""allow one best submission per student and problem

Revision ID: c3f1a9d27b60
Revises: 7740cbfd62cd
Create Date: 2026-12-31 11:00:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = 'c3f1a9d27b60'
down_revision: str | None = '7740cbfd62cd'
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Repair duplicates left by the old grading code. Keep the submission the grade points to,
    # or the newest one if there is no grade. Only the is_best flag changes.
    op.execute(
        """
        UPDATE submissions SET is_best = false
        WHERE id IN (
            SELECT id FROM (
                SELECT s.id,
                       row_number() OVER (
                           PARTITION BY s.student_id, s.problem_id
                           ORDER BY (g.id IS NOT NULL) DESC, s.submitted_at DESC, s.id
                       ) AS position
                FROM submissions s
                LEFT JOIN grades g ON g.submission_id = s.id
                WHERE s.is_best
            ) ranked
            WHERE position > 1
        )
        """
    )
    op.create_index(
        'uq_submissions_best',
        'submissions',
        ['student_id', 'problem_id'],
        unique=True,
        postgresql_where=sa.text('is_best'),
    )


def downgrade() -> None:
    op.drop_index('uq_submissions_best', table_name='submissions')
