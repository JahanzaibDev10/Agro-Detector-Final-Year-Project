import json
from datetime import timedelta

from bson import BSON
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pymongo.errors import DuplicateKeyError, PyMongoError

from . import schemas as s
from .database import change, database, insert, log_action, now, oid, public
from .images import image_fields
from .mail import confirmation, notify_contact
from .security import COOKIE, admin, digest, identity, limit, revoke

router = APIRouter(tags=["Records"])
db_dep = Depends(database)
auth = Depends(identity)
staff = Depends(admin)
active = {"deleted_at": None}


def page_of(collection, query, page, size, projection=None):
    cursor = (
        collection.find(query, projection)
        .sort("_id", -1)
        .skip((page - 1) * size)
        .limit(size)
    )
    return {
        "items": [public(x) for x in cursor],
        "total": collection.count_documents(query),
        "page": page,
        "pageSize": size,
    }


def list_route(path, collection, scope):
    def listing(
        page: int = Query(1, ge=1, le=100000),
        pageSize: int = Query(25, ge=1, le=100),
        user=staff if scope == "admin" else auth,
        db=db_dep,
    ):
        q = active.copy()
        if scope == "owned":
            q["owner"] = user["_id"]
        if scope == "published":
            q["status"] = "Approved"
        projection = (
            {
                k: 1
                for k in (
                    "name",
                    "email",
                    "mobile",
                    "district",
                    "role",
                    "status",
                    "created",
                    "verified",
                )
            }
            if collection == "users"
            else None
        )
        return page_of(db[collection], q, page, pageSize, projection)

    listing.__name__ = "list_" + path.strip("/").replace("/", "_").replace("-", "_")
    router.add_api_route(path, listing, methods=["GET"])


for path, collection in {
    "detections": "detections",
    "recommendations": "recommendations",
    "feedback/me": "feedback",
    "notifications": "notifications",
    "chat/conversations": "chat_history",
    "weather/history": "weather_history",
}.items():
    list_route("/" + path, collection, "owned")
for path, collection in {
    "users": "users",
    "detections": "detections",
    "contact-messages": "contact_messages",
    "feedback": "feedback",
    "activity-logs": "activity_logs",
    "datasets": "datasets",
    "dataset-versions": "dataset_versions",
    "models": "models",
    "knowledge-base": "knowledge",
    "diseases": "diseases",
}.items():
    list_route("/admin/" + path, collection, "admin")
list_route("/knowledge-base", "knowledge", "published")
# Reference information is public. Only these fields can appear on the public site.
reference_fields = {
    key: 1 for key in ("name", "symptoms", "treatment", "prevention", "source")
}


@router.get("/diseases")
def disease_list(
    page: int = Query(1, ge=1, le=100000),
    pageSize: int = Query(25, ge=1, le=100),
    db=db_dep,
):
    return page_of(db.diseases, active, page, pageSize, reference_fields)


@router.post("/contact", status_code=201)
def contact(data: s.Contact, request: Request, db=db_dep):
    limit(request, "contact", 5, 300)
    owner = None
    if request.cookies.get(COOKIE):
        try:
            owner = identity(request, db)["_id"]
        except HTTPException as e:
            if e.status_code != 401:
                raise
    cfg = request.app.state.settings
    stamp = now()
    bucket = int(stamp.timestamp()) // 300
    content = json.dumps(data.model_dump(), sort_keys=True)
    key = digest(f"{bucket}:{content}")
    previous = db.contact_messages.find_one(
        {
            "submission_key": {"$in": [key, digest(f"{bucket - 1}:{content}")]},
            "created_at": {"$gt": stamp - timedelta(minutes=5)},
        }
    )
    if previous:
        return receipt(previous)
    try:
        row = insert(
            db,
            "contact_messages",
            dict(
                **data.model_dump(),
                owner=owner,
                status="New",
                delivery="pending",
                submission_key=key,
                confirmation="skipped",
            ),
        )
    except DuplicateKeyError:
        row = db.contact_messages.find_one({"submission_key": key})
        if not row:
            raise
        return receipt(row)
    status = notify_contact(cfg, row)
    try:
        row = change(db, "contact_messages", {"_id": row["_id"]}, {"delivery": status})
        if cfg.mail_ready and data.email != cfg.contact_receiver_email.lower():
            # One generic acknowledgement per address per UTC hour, across workers.
            confirm_key = digest(f"{int(stamp.timestamp()) // 3600}:{data.email}")
            try:
                change(
                    db,
                    "contact_messages",
                    {"_id": row["_id"]},
                    {"confirmation_key": confirm_key, "confirmation": "pending"},
                )
            except DuplicateKeyError:
                return receipt(row)
            change(
                db,
                "contact_messages",
                {"_id": row["_id"]},
                {"confirmation": confirmation(cfg, row)},
            )
    except PyMongoError:
        # The message is already stored. A pending outcome requires manual reconciliation.
        pass
    return receipt(row)


def receipt(row):
    return {
        "id": str(row["_id"]),
        "submitted_at": row["created_at"],
        "delivery": row["delivery"],
    }


@router.post("/admin/contact-messages/{id}/retry")
def retry_contact(id: str, request: Request, user=staff, db=db_dep):
    limit(request, "contact-retry", 5, 300)
    cfg = request.app.state.settings
    if not cfg.mail_ready:
        raise HTTPException(503, "Configure SMTP before retrying.")
    row = db.contact_messages.find_one_and_update(
        {"_id": oid(id), "delivery": {"$in": ["failed", "unconfigured"]}},
        {"$set": {"delivery": "pending", "updated_at": now()}},
    )
    if not row:
        raise HTTPException(
            409, "Only failed or unconfigured notifications can be retried."
        )
    result = notify_contact(cfg, row)
    row = change(db, "contact_messages", {"_id": row["_id"]}, {"delivery": result})
    log_action(db, user, "Contact notification " + result, id)
    return public(row)


@router.get("/detections/{id}")
def detection(id: str, user=auth, db=db_dep):
    return public(
        db.detections.find_one({"owner": user["_id"], "_id": oid(id), **active})
    )


@router.post("/detections", status_code=201)
def capture(data: s.Detection, request: Request, user=auth, db=db_dep):
    limit(request, "image", 12)
    if data.manual and data.type != "soil":
        raise HTTPException(422, "Manual input is for soil only")
    row = insert(
        db,
        "detections",
        {
            "owner": user["_id"],
            "type": data.type,
            **image_fields(request, "detections", data.image),
            "location": data.location or user["district"],
            "date": now(),
            "saved": True,
            "prediction": data.manual,
            "confidence": None,
            "model": None,
            "status": "Manual" if data.manual else "Awaiting inference",
        },
    )
    return public(row)


@router.patch("/detections/{id}")
def save_detection(id: str, data: s.DetectionEdit, user=auth, db=db_dep):
    fields = {"saved": True}
    q = {"owner": user["_id"], "_id": oid(id), **active}
    if data.manual:
        q["type"] = "soil"
        fields.update(
            prediction=data.manual, status="Manual", confidence=None, model=None
        )
    return public(change(db, "detections", q, fields))


@router.get("/diseases/{id}")
def disease(id: str, db=db_dep):
    return public(db.diseases.find_one({"_id": oid(id), **active}, reference_fields))


@router.post("/recommendations", status_code=201)
def save_plan(data: s.Recommendation, user=auth, db=db_dep):
    return public(
        insert(
            db,
            "recommendations",
            dict(**data.model_dump(), date=now(), owner=user["_id"]),
        )
    )


@router.post("/feedback", status_code=201)
def feedback(data: s.Feedback, user=auth, db=db_dep):
    fields = data.model_dump(exclude={"analysis"})
    if data.analysis:
        detection(data.analysis, user, db)
        fields["analysis"] = oid(data.analysis)
    return public(
        insert(
            db,
            "feedback",
            dict(
                **fields,
                owner=user["_id"],
                date=now(),
                name=user["name"],
                status="Pending",
            ),
        )
    )


@router.patch("/notifications/{id}/read")
def read_notification(id: str, data: s.AlertEdit, user=auth, db=db_dep):
    return public(
        change(
            db,
            "notifications",
            {"_id": oid(id), "owner": user["_id"]},
            data.model_dump(exclude_none=True) or {"read": True},
        )
    )


@router.post("/admin/users/{id}/notifications", status_code=201)
def notify(id: str, data: s.Alert, user=staff, db=db_dep):
    target = oid(id)
    if not db.users.find_one({"_id": target, **active}):
        raise HTTPException(404, "User not found")
    result = insert(
        db,
        "notifications",
        dict(**data.model_dump(), owner=target, date=now(), read=False, muted=False),
    )
    log_action(db, user, "Notification sent", id)
    return public(result)


@router.post("/chat/conversations", status_code=201)
def create_conversation(data: s.Conversation, user=auth, db=db_dep):
    if any(m.role != "user" for m in data.messages):
        raise HTTPException(422, "Only user messages can be added.")
    return public(
        insert(db, "chat_history", dict(**data.model_dump(), owner=user["_id"]))
    )


@router.put("/chat/conversations/{id}")
def update_conversation(id: str, data: s.Conversation, user=auth, db=db_dep):
    if any(m.role != "user" for m in data.messages):
        raise HTTPException(422, "Assistant unavailable")
    return public(
        change(
            db,
            "chat_history",
            {"_id": oid(id), "owner": user["_id"], **active},
            data.model_dump(),
        )
    )


@router.delete("/detections/{id}")
@router.delete("/recommendations/{id}")
@router.delete("/chat/conversations/{id}")
def archive(id: str, request: Request, user=auth, db=db_dep):
    collection = {
        "detections": "detections",
        "recommendations": "recommendations",
        "chat": "chat_history",
    }[request.url.path.split("/")[2]]
    change(
        db,
        collection,
        {"_id": oid(id), "owner": user["_id"], **active},
        {"deleted_at": now()},
    )
    return {"ok": True}


@router.patch("/admin/users/{id}")
def edit_access(id: str, data: s.AdminUpdate, request: Request, user=staff, db=db_dep):
    if oid(id) == user["_id"]:
        raise HTTPException(409, "Cannot change your own privileges.")
    fields = data.model_dump(exclude_none=True)
    if not fields:
        raise HTTPException(422, "No changes")
    target = db.users.find_one({"_id": oid(id), **active})
    if not target:
        raise HTTPException(404, "Account unavailable.")
    primary = request.app.state.settings.admin_email
    if target["email"] == primary:
        raise HTTPException(409, "The primary administrator is protected.")
    if target["role"] == "admin" and user["email"] != primary:
        raise HTTPException(
            403, "Only the primary administrator can manage other administrators."
        )
    if "role" in fields:
        if not user.get("verified"):
            raise HTTPException(403, "Verify your email before changing roles.")
        if fields["role"] == "admin" and not target.get("verified"):
            raise HTTPException(
                409, "The user must verify their email before promotion."
            )
    row = db.users.find_one_and_update(
        {"_id": oid(id), "auth_version": target["auth_version"], **active},
        {"$set": {**fields, "updated_at": now()}, "$inc": {"auth_version": 1}},
        return_document=True,
    )
    if not row:
        raise HTTPException(404, "User not found")
    revoke(db, row)
    log_action(db, user, "Changed user " + ", ".join(fields.keys()), id)
    return {k: v for k, v in public(row).items() if k not in ("farm", "preferences")}


@router.patch("/admin/contact-messages/{id}")
def review_message(id: str, data: s.Status, user=staff, db=db_dep):
    if data.status not in ["New", "Read", "Resolved"]:
        raise HTTPException(422, "Invalid status")
    row = change(db, "contact_messages", {"_id": oid(id)}, data.model_dump())
    log_action(db, user, "Contact message " + data.status, id)
    return public(row)


@router.patch("/admin/feedback/{id}")
def review_feedback(id: str, data: s.Status, user=staff, db=db_dep):
    if data.status not in ("Pending", "Reviewed", "Resolved"):
        raise HTTPException(422, "Invalid status")
    row = change(db, "feedback", {"_id": oid(id)}, data.model_dump())
    log_action(db, user, "Feedback " + data.status, id)
    return public(row)


def resource(path, collection, schema):
    def create(data: schema, request: Request, user=staff, db=db_dep):
        fields = data.model_dump()
        if collection == "datasets":
            fields.update(image_fields(request, collection, fields.pop("image")))
        if collection == "knowledge":
            fields["updated"] = now()
        if collection == "models":
            fields["date"] = now()
        row = insert(db, collection, fields)
        log_action(db, user, "Created " + collection, row["_id"])
        return public(row)

    edit_schema = s.DatasetMetadata if collection == "datasets" else schema

    def update(id: str, data: edit_schema, user=staff, db=db_dep):
        fields = data.model_dump()
        if collection == "knowledge":
            fields["updated"] = now()
        row = change(db, collection, {"_id": oid(id), **active}, fields)
        log_action(db, user, "Updated " + collection, id)
        return public(row)

    def remove(id: str, user=staff, db=db_dep):
        change(db, collection, {"_id": oid(id), **active}, {"deleted_at": now()})
        log_action(db, user, "Archived " + collection, id)
        return {"ok": True}

    for handler, method, suffix in (
        (create, "POST", ""),
        (update, "PUT", "/{id}"),
        (remove, "DELETE", "/{id}"),
    ):
        handler.__name__ = handler.__name__ + "_" + collection
        router.add_api_route(
            "/admin/" + path + suffix,
            handler,
            methods=[method],
            status_code=201 if method == "POST" else 200,
        )


resource("knowledge-base", "knowledge", s.Knowledge)
resource("datasets", "datasets", s.Dataset)
resource("models", "models", s.Model)
resource("diseases", "diseases", s.Disease)


@router.post("/admin/dataset-versions", status_code=201)
def snapshot(data: s.Version, user=staff, db=db_dep):
    ids = [oid(i) for i in data.ids]
    records = list(db.datasets.find({"_id": {"$in": ids}, **active}, {"image": 0}))
    if len(records) != len(ids):
        raise HTTPException(409, "Dataset changed")
    if sum(len(BSON.encode(record)) for record in records) > 12_000_000:
        raise HTTPException(413, "Select a smaller dataset for this version.")
    result = insert(
        db,
        "dataset_versions",
        {
            "name": data.name,
            "date": now(),
            "count": len(ids),
            "images": [public(x) for x in records],
        },
    )
    log_action(db, user, "Created dataset version", data.name)
    return public(result)


@router.get("/admin/settings")
def config(user=staff, db=db_dep):
    doc = db.settings.find_one({"_id": "platform"})
    return (
        s.Config(**{k: doc[k] for k in ("name", "notice")}).model_dump() if doc else {}
    )


@router.put("/admin/settings")
def update_config(data: s.Config, user=staff, db=db_dep):
    db.settings.update_one(
        {"_id": "platform"},
        {
            "$set": {**data.model_dump(), "updated_at": now()},
            "$setOnInsert": {"created_at": now()},
        },
        upsert=True,
    )
    log_action(db, user, "Updated platform settings", "platform")
    return data


@router.get("/admin/dashboard")
def dashboard(user=staff, db=db_dep):
    totals = {
        name: db[name].count_documents(active)
        for name in (
            "users",
            "detections",
            "feedback",
            "datasets",
            "models",
            "contact_messages",
            "diseases",
        )
    }
    totals["active"] = db.users.count_documents({"status": "Active", **active})
    totals["verified"] = db.users.count_documents({"verified": True, **active})
    totals["unverified"] = totals["users"] - totals["verified"]
    totals["unread"] = db.contact_messages.count_documents({"status": "New", **active})
    totals["farmers"] = db.users.count_documents({"role": "farmer", **active})
    totals["byDisease"] = list(
        db.detections.aggregate(
            [
                {"$match": {"type": "leaf", "prediction": {"$ne": None}, **active}},
                {"$group": {"_id": "$prediction", "count": {"$sum": 1}}},
            ]
        )
    )
    totals["pending"] = db.detections.count_documents(
        {"status": "Awaiting inference", **active}
    )
    return totals
