"""Background scheduler for periodic tasks (deadline reminders, etc.)."""
import asyncio
import logging

logger = logging.getLogger(__name__)

_scheduler_task: asyncio.Task[None] | None = None


async def _run_scheduler() -> None:
    while True:
        try:
            await asyncio.sleep(3600)  # Run every hour
            from app.db.session import AsyncSessionLocal
            from app.services.notification_service import send_deadline_reminders

            async with AsyncSessionLocal() as db:
                await send_deadline_reminders(db)
            logger.info("Deadline reminders sent")
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.exception("Scheduler error: %s", exc)


def start_scheduler() -> asyncio.Task[None]:
    global _scheduler_task
    _scheduler_task = asyncio.create_task(_run_scheduler())
    return _scheduler_task


def stop_scheduler() -> None:
    global _scheduler_task
    if _scheduler_task and not _scheduler_task.done():
        _scheduler_task.cancel()
