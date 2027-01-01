from time import perf_counter
from typing import Protocol

from fastapi import APIRouter, HTTPException, Request
from pymongo.errors import PyMongoError

from .database import now


class Inference(Protocol):
    def predict(self, kind: str, image: bytes) -> tuple[str, float]: ...


class Weather(Protocol):
    def forecast(self, location: str) -> dict: ...


class Chat(Protocol):
    def reply(self, message: str, context: str | None) -> str: ...


class ImageStorage(Protocol):
    def store(self, image: bytes) -> str: ...


class Guidance(Protocol):
    def treatment(self, disease: str) -> str: ...


router = APIRouter(tags=["Services"])


@router.get("/health")
def health():
    return {"status": "Connected", "checked_at": now()}


async def probe(request):
    start = perf_counter()
    manager = request.app.state.mongo
    if not manager.settings.mongodb_uri.get_secret_value():
        status = "Configuration required"
    else:
        try:
            result = await manager.ping()
            status = "Connected" if result.get("ok") == 1 else "Disconnected"
        except (HTTPException, PyMongoError, ValueError, TypeError, OSError):
            status = "Disconnected"
    return {
        "status": status,
        "latency_ms": round((perf_counter() - start) * 1000, 2),
        "checked_at": now(),
    }


@router.get("/health/database")
async def database_health(request: Request):
    return await probe(request)


@router.get("/health/services")
async def services(request: Request):
    return {
        "database": await probe(request),
        "backend": health(),
        "inference": "Not Connected",
        "weather": "Not Connected",
        "chatbot": "Not Connected",
    }


@router.get("/weather/current")
@router.get("/weather/forecast")
@router.post("/chat/message")
@router.post("/analysis/{category}")
def unavailable():
    raise HTTPException(503, "Service not connected.")
