"""Private, immutable image files. Only database identifiers appear in URLs."""

import base64
import io
import re
import secrets

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse
from PIL import Image, ImageOps

from .database import oid
from .security import authenticated, db_dep

router = APIRouter(tags=["Images"])


def image_fields(request, collection, data):
    folder = request.app.state.settings.image_directory
    key = secrets.token_hex(24) + ".jpg"
    uid = ObjectId()
    raw = base64.b64decode(data.split(",", 1)[1], validate=True)
    try:
        with Image.open(io.BytesIO(raw)) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
            image.thumbnail((1920, 1920))
            image.info.clear()
            buf = io.BytesIO()
            image.save(buf, format="JPEG", quality=88)
    except (ValueError, OSError):
        raise HTTPException(422, "Unable to decode image")
    try:
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        with (folder / key).open("xb") as stream:
            stream.write(buf.getbuffer())
    except OSError:
        raise HTTPException(503, "Private image storage unavailable")
    return {
        "_id": uid,
        "image_key": key,
        "image": f"/images/{collection}/{uid}",
        "image_bytes": buf.tell(),
        "width": image.width,
        "height": image.height,
    }


@router.get("/images/{collection}/{id}", response_class=FileResponse)
def download(
    collection: str,
    id: str,
    request: Request,
    user=authenticated,
    db=db_dep,
):
    if collection not in ("datasets", "detections"):
        raise HTTPException(404, "Image not found")
    query = {"_id": oid(id), "deleted_at": None}
    if user["role"] != "admin":
        if collection != "detections":
            raise HTTPException(403, "Administrator access required")
        query["owner"] = user["_id"]
    doc = db[collection].find_one(query, {"image_key": 1})
    key = (doc or {}).get("image_key", "")
    if not re.fullmatch(r"[0-9a-f]{48}\.jpg", key):
        raise HTTPException(404, "Image not found")
    path = request.app.state.settings.image_directory / key
    if not path.is_file() or path.is_symlink():
        raise HTTPException(404, "Image file unavailable")
    return FileResponse(path, media_type="image/jpeg")
