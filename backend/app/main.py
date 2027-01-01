import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import DuplicateKeyError, PyMongoError
from starlette.concurrency import run_in_threadpool

from . import auth, images, records, services
from .config import Settings
from .database import Database

logger = logging.getLogger("uvicorn.error")


def error(status, detail):
    return JSONResponse({"detail": detail}, status_code=status)


def create_app(settings=None):
    cfg = settings or Settings()
    manager = Database(cfg)

    @asynccontextmanager
    async def lifespan(application):
        if cfg.mongodb_uri.get_secret_value():
            try:
                await run_in_threadpool(manager.connect)
            except HTTPException:
                logger.warning(
                    "MongoDB unavailable; database routes will retry on demand."
                )
        else:
            logger.warning("MongoDB configuration required.")
        try:
            yield
        finally:
            await manager.close_monitor()
            await run_in_threadpool(manager.close)

    app = FastAPI(title="Agro-Detector", version="1.0", lifespan=lifespan)
    app.state.mongo = manager
    app.state.settings = cfg

    @app.middleware("http")
    async def protect(request: Request, call_next):
        origin = request.headers.get("origin")
        if (
            request.method not in ("GET", "HEAD", "OPTIONS")
            and origin
            and origin != cfg.frontend_url
        ):
            return error(403, "Origin denied")
        if request.headers.get(
            "sec-fetch-site"
        ) == "cross-site" and request.method not in ("GET", "HEAD", "OPTIONS"):
            return error(403, "Cross-site request denied")
        if request.method in {"POST", "PUT", "PATCH"} and not request.headers.get(
            "content-length"
        ):
            return error(411, "Content length required")
        if (
            request.headers.get("content-length", "0").isdigit()
            and int(request.headers.get("content-length", "0")) > 4500000
        ):
            return error(413, "Payload too large")
        try:
            response = await call_next(request)
        except Exception as exc:  # noqa: BLE001 - final boundary must not expose driver errors
            logger.error("Request failed (%s)", type(exc).__name__)
            response = error(500, "Internal service error.")
        response.headers.update(
            {
                "X-Content-Type-Options": "nosniff",
                "X-Frame-Options": "DENY",
                "Referrer-Policy": "no-referrer",
                "Cache-Control": "no-store",
            }
        )
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[cfg.frontend_url],
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.exception_handler(RequestValidationError)
    async def invalid(request, exc):
        return error(
            422,
            "Invalid input. Check "
            + ", ".join(
                sorted(
                    {
                        str(e["loc"][1])
                        for e in exc.errors()
                        if len(e["loc"]) > 1
                        and e["loc"][1]
                        in {
                            "name",
                            "email",
                            "mobile",
                            "password",
                            "phone",
                            "subject",
                            "message",
                            "acres",
                            "image",
                            "content",
                            "rating",
                        }
                    }
                )
                or ["form fields"]
            )
            + ".",
        )

    @app.exception_handler(DuplicateKeyError)
    async def duplicate(request, exc):
        return error(409, "A matching record already exists.")

    @app.exception_handler(PyMongoError)
    async def database_failure(request, exc):
        return error(503, "Database operation failed.")

    for router in (auth.router, records.router, services.router, images.router):
        app.include_router(router, prefix="/api")
    return app


app = create_app()
