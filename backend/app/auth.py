import logging
import secrets
from datetime import timedelta

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Request,
    Response,
)
from pymongo.errors import PyMongoError

from . import schemas as s
from .database import change, database, insert, log_action, now, public
from .mail import account_link
from .security import (
    COOKIE,
    check_password,
    clear,
    digest,
    hasher,
    identity,
    issue,
    limit,
    revoke,
)

router = APIRouter(tags=["Account"])
db_dep = Depends(database)
auth = Depends(identity)


def create_user(db, data, role="farmer"):
    values = data.model_dump(exclude={"password"})
    user = insert(
        db,
        "users",
        {
            **values,
            "password_hash": hasher.hash(data.password),
            "role": role,
            "status": "Active",
            "created": now(),
            "auth_version": 0,
            "verified": False,
            "preferences": s.Preferences().model_dump(),
            "farm": s.Farm(name=data.name, district=data.district).model_dump(),
        },
    )
    insert(
        db,
        "notifications",
        {
            "owner": user["_id"],
            "title": "Welcome to Agro-Detector",
            "severity": "Low",
            "action": "Complete your farm profile to personalize guidance.",
            "date": now(),
            "read": False,
            "muted": False,
        },
    )
    log_action(db, user, "Account created", user["_id"])
    return user


@router.post("/auth/register", status_code=201)
def register(
    tasks: BackgroundTasks,
    data: s.Register,
    request: Request,
    response: Response,
    db=db_dep,
):
    limit(request, "register", 8)
    cfg = request.app.state.settings
    if data.email == cfg.admin_email:
        raise HTTPException(409, "A matching record already exists.")
    user = create_user(db, data)
    issue(request, response, db, user)
    if cfg.mail_ready:
        tasks.add_task(queue_link, cfg, db, user, "verify-account")
    return {**public(user), "verification_queued": cfg.mail_ready}


@router.post("/auth/login")
def login(data: s.Login, request: Request, response: Response, db=db_dep):
    limit(request, "login", 12)
    identifier = data.identifier.lower()
    try:
        identifier = s.mobile(identifier)
    except ValueError:
        pass
    user = db.users.find_one({"$or": [{"email": identifier}, {"mobile": identifier}]})
    check_password(user, data.password)
    if user["status"] != "Active" or (user["role"] == "admin") != data.admin:
        raise HTTPException(403, "Account unavailable in this workspace.")
    issue(request, response, db, user, data.remember)
    log_action(db, user, "Signed in", user["_id"])
    return public(user)


@router.post("/auth/logout")
def logout(request: Request, response: Response, db=db_dep):
    clear(response)
    if request.cookies.get(COOKIE):
        try:
            identity(request, db)
        except HTTPException as exc:
            if exc.status_code != 401:
                raise
        else:
            change(
                db, "user_sessions", {"_id": request.state.session}, {"revoked": True}
            )
    return {"ok": True}


@router.get("/auth/me")
@router.get("/users/me")
def me(user=auth):
    return public(user)


@router.patch("/users/me")
def update(
    data: s.UpdateAccount,
    request: Request,
    response: Response,
    tasks: BackgroundTasks,
    user=auth,
    db=db_dep,
):
    limit(request, "update", 10)
    fields = data.model_dump(exclude_none=True, exclude={"current_password"})
    if not fields:
        raise HTTPException(422, "No changes")
    for field in ("name", "district"):
        if field in fields and user["farm"].get(field) == user[field]:
            fields[f"farm.{field}"] = fields[field]
    if any(k in fields and fields[k] != user[k] for k in ("email", "mobile")):
        check_password(user, data.current_password or "")
        if fields.get("email", user["email"]) != user["email"]:
            cfg = request.app.state.settings
            if (
                user["role"] == "admin"
                or fields["email"] == cfg.admin_email
                or user["email"] == cfg.admin_email
            ):
                raise HTTPException(
                    403, "Administrator email changes require local provisioning."
                )
            fields.update(verified=False, auth_version=user["auth_version"] + 1)
    record = change(
        db, "users", {"_id": user["_id"], "auth_version": user["auth_version"]}, fields
    )
    if "verified" in fields:
        revoke(db, user)
        issue(request, response, db, record)
        if cfg.mail_ready:
            tasks.add_task(queue_link, cfg, db, record, "verify-account")
    log_action(db, user, "Updated account", user["_id"])
    return public(record)


@router.delete("/users/me")
def deactivate(response: Response, user=auth, db=db_dep):
    if user["role"] == "admin":
        raise HTTPException(403, "Administrators cannot deactivate themselves.")
    change(
        db,
        "users",
        {"_id": user["_id"], "role": "farmer", "auth_version": user["auth_version"]},
        {"status": "Deactivated", "deleted_at": now()},
    )
    revoke(db, user)
    clear(response)
    log_action(db, user, "Deactivated account", user["_id"])
    return {"ok": True}


def replace_password(db, user, password):
    row = change(
        db,
        "users",
        {"_id": user["_id"], "auth_version": user["auth_version"]},
        {
            "password_hash": hasher.hash(password),
            "auth_version": user["auth_version"] + 1,
        },
    )
    revoke(db, user)
    log_action(db, user, "Changed password", user["_id"])
    return row


@router.put("/users/me/password")
def password(
    data: s.ChangePassword, request: Request, response: Response, user=auth, db=db_dep
):
    limit(request, "password", 6)
    check_password(user, data.current_password)
    issue(request, response, db, replace_password(db, user, data.password))
    return {"ok": True}


@router.get("/profile")
def profile(user=auth):
    return user["farm"]


@router.put("/profile")
def save_profile(data: s.Farm, user=auth, db=db_dep):
    return change(
        db,
        "users",
        {"_id": user["_id"]},
        {"farm": data.model_dump(), "district": data.district, "name": data.name},
    )["farm"]


@router.get("/preferences")
def prefs(user=auth):
    return user["preferences"]


@router.put("/preferences")
def save_prefs(data: s.Preferences, user=auth, db=db_dep):
    if data.email and not user.get("verified"):
        raise HTTPException(403, "Verify your email before enabling email updates.")
    return change(
        db, "users", {"_id": user["_id"]}, {"preferences": data.model_dump()}
    )["preferences"]


def send_link(cfg, db, user, kind):
    if not cfg.mail_ready:
        raise HTTPException(
            503, "Account email is currently unavailable. Please try later."
        )
    verify = kind == "verify-account"
    stamp = now()
    field = "verification_sent_at" if verify else "reset_sent_at"
    query = {
        "_id": user["_id"],
        "auth_version": user["auth_version"],
        "status": "Active",
        "$or": [
            {field: {"$exists": False}},
            {field: {"$lte": stamp - timedelta(seconds=60)}},
        ],
    }
    if verify:
        query["verified"] = {"$ne": True}
    if not db.users.update_one(query, {"$set": {field: stamp}}).matched_count:
        raise HTTPException(
            429, "Please wait one minute before requesting another link."
        )
    ttl = (
        timedelta(hours=cfg.email_verification_token_expire_hours)
        if verify
        else timedelta(minutes=cfg.password_reset_token_expire_minutes)
    )
    token = secrets.token_urlsafe(40)
    record = insert(
        db,
        "password_reset_tokens",
        {
            "owner": user["_id"],
            "token_hash": digest(token),
            "kind": kind,
            "email": user["email"],
            "version": user["auth_version"],
            "expires_at": stamp + ttl,
            "used": False,
        },
    )
    result = account_link(cfg, user["email"], kind, token)
    if result != "accepted":
        if result != "unknown":
            db.password_reset_tokens.update_one(
                {"_id": record["_id"]}, {"$set": {"used": True}}
            )
        raise HTTPException(
            503,
            "Email submission could not be confirmed. Check your inbox or retry in a minute.",
        )


def queue_link(cfg, db, user, kind):
    # Runs in a worker after the HTTP response, including lookup for recovery.
    try:
        if kind == "reset-password":
            user = db.users.find_one({"email": user, "status": "Active"})
        if user:
            send_link(cfg, db, user, kind)
    except (HTTPException, PyMongoError, ValueError) as exc:
        logging.getLogger("uvicorn.error").warning(
            "Account email unavailable (%s)", type(exc).__name__
        )


def consume(db, token, kind):
    doc = db.password_reset_tokens.find_one_and_update(
        {
            "token_hash": digest(token),
            "used": False,
            "kind": kind,
            "expires_at": {"$gt": now()},
        },
        {"$set": {"used": True, "updated_at": now()}},
    )
    user = doc and db.users.find_one(
        {
            "_id": doc["owner"],
            "email": doc["email"],
            "auth_version": doc["version"],
            "status": "Active",
        }
    )
    if not user:
        raise HTTPException(400, "Invalid or expired link.")
    return user


@router.post("/auth/forgot-password")
def forgot(data: s.Recovery, request: Request, tasks: BackgroundTasks, db=db_dep):
    limit(request, "recovery", 4, 600)
    cfg = request.app.state.settings
    if not cfg.mail_ready:
        raise HTTPException(
            503, "Account email is currently unavailable. Please try later."
        )
    tasks.add_task(queue_link, cfg, db, data.email, "reset-password")
    return {"ok": True}


@router.post("/auth/reset-password")
def reset(data: s.Reset, request: Request, db=db_dep):
    limit(request, "reset", 6)
    user = consume(db, data.token, "reset-password")
    replace_password(db, user, data.password)
    return {
        "ok": True,
        "login": "/admin/login" if user["role"] == "admin" else "/login",
    }


@router.post("/auth/request-verification")
def verification(request: Request, user=auth, db=db_dep):
    limit(request, "verify", 4, 600)
    if user.get("verified"):
        raise HTTPException(409, "Your email is already verified.")
    send_link(request.app.state.settings, db, user, "verify-account")
    return {"ok": True}


@router.post("/auth/verify")
def verify(data: s.Verify, request: Request, db=db_dep):
    limit(request, "verify-link", 10)
    user = consume(db, data.token, "verify-account")
    row = db.users.find_one_and_update(
        {
            "_id": user["_id"],
            "email": user["email"],
            "auth_version": user["auth_version"],
            "verified": {"$ne": True},
            "status": "Active",
        },
        {"$set": {"verified": True, "updated_at": now()}},
    )
    if not row:
        raise HTTPException(400, "Invalid or expired link.")
    log_action(db, user, "Verified email", user["_id"])
    return {
        "ok": True,
        "login": "/admin/login" if user["role"] == "admin" else "/login",
    }
