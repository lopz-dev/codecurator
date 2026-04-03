# Import all models so Alembic can detect them
from app.models.user import User, RefreshToken  # noqa: F401
from app.models.class_ import Class  # noqa: F401
from app.models.enrollment import Enrollment  # noqa: F401
from app.models.problem import Problem  # noqa: F401
from app.models.test_case import TestCaseVersion, TestCase  # noqa: F401
from app.models.submission import Submission, SubmissionResult  # noqa: F401
from app.models.grade import Grade  # noqa: F401
from app.models.platform_config import PlatformConfig  # noqa: F401
from app.models.notification import Notification  # noqa: F401
