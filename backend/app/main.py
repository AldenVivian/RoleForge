from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import profile, jobs, referrals, referral_messages, referrer_community, applications, salary, companies, coach, notifications, analytics, auth_extension
from app.config import settings
from app.logging_config import setup_logging, get_logger


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    setup_logging(debug=settings.DEBUG)
    logger = get_logger("roleforge")
    logger.info("application_started", debug=settings.DEBUG)
    yield
    # Shutdown
    logger.info("application_shutdown")


app = FastAPI(
    title="RoleForge API",
    description="AI-powered job search copilot for the Indian market",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^chrome-extension://.*$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(profile.router, prefix="/api/v1", tags=["profile"])
app.include_router(jobs.router, prefix="/api/v1", tags=["jobs"])
app.include_router(referrals.router, prefix="/api/v1", tags=["referrals"])
app.include_router(referral_messages.router, prefix="/api/v1", tags=["referral-messages"])
app.include_router(referrer_community.router, prefix="/api/v1", tags=["referrer-community"])
app.include_router(applications.router, prefix="/api/v1", tags=["applications"])
app.include_router(salary.router, prefix="/api/v1", tags=["salary"])
app.include_router(companies.router, prefix="/api/v1", tags=["companies"])
app.include_router(coach.router, prefix="/api/v1", tags=["coach"])
app.include_router(notifications.router, prefix="/api/v1", tags=["notifications"])
app.include_router(analytics.router, prefix="/api/v1", tags=["analytics"])
app.include_router(auth_extension.router, prefix="/api/v1", tags=["auth-extension"])


@app.get("/health")
async def health_check():
    return {"status": "ok"}
