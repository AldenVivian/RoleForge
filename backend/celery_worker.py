from __future__ import annotations

from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery_app = Celery(
    "roleforge",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="Asia/Kolkata",
    enable_utc=True,
)

# Auto-discover tasks
celery_app.autodiscover_tasks(["app.workers", "app.scrapers"])

# Scheduled tasks
celery_app.conf.beat_schedule = {
    "scrape-naukri": {
        "task": "app.scrapers.scheduler.scrape_naukri",
        "schedule": crontab(minute=0, hour="*/6"),  # Every 6 hours
    },
    "scrape-linkedin": {
        "task": "app.scrapers.scheduler.scrape_linkedin",
        "schedule": crontab(minute=30, hour="*/6"),
    },
    "generate-embeddings": {
        "task": "app.workers.embedding_generator.generate_embeddings",
        "schedule": crontab(minute="*/30"),  # Every 30 minutes
    },
    "freshness-decay": {
        "task": "app.workers.embedding_generator.decay_freshness",
        "schedule": crontab(minute=0, hour=0),  # Daily at midnight IST
    },
    "referral-follow-ups": {
        "task": "app.workers.referral_followups.check_follow_ups",
        "schedule": crontab(minute=30, hour=3),  # 9:00 AM IST (3:30 UTC)
    },
    "referrer-monthly-reset": {
        "task": "app.workers.referral_followups.reset_monthly_referrals",
        "schedule": crontab(minute=0, hour=18, day_of_month=28),  # ~1st of month IST
    },
    "scrape-glassdoor-weekly": {
        "task": "app.scrapers.scheduler.scrape_glassdoor",
        "schedule": crontab(minute=0, hour=2, day_of_week=0),  # Sunday 2 AM IST
    },
    "scrape-fishbowl-weekly": {
        "task": "app.scrapers.scheduler.scrape_fishbowl",
        "schedule": crontab(minute=0, hour=4, day_of_week=0),  # Sunday 4 AM IST
    },
}
