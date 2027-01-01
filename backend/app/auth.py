import secrets
import smtplib
from datetime import timedelta
from email.message import EmailMessage

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from . import schemas as s
from .database import change, database, insert, log_action, now, public
from .mail import smtp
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
def register(data: s.Register, request: Request, response: Response, db=db_dep):
    limit(request, "register", 8)
    user = create_user(db, data)
    issue(request, response, db, user)
    return public(user)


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
def logout(request: Request, response: Response):
    clear(response)
    if request.cookies.get(COOKIE):
        db = database(request)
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
def update(data: s.UpdateAccount, request: Request, user=auth, db=db_dep):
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
            fields["verified"] = False
    record = change(
        db, "users", {"_id": user["_id"], "auth_version": user["auth_version"]}, fields
    )
    log_action(db, user, "Updated account", user["_id"])
    return public(record)


@router.delete("/users/me")
def deactivate(response: Response, user=auth, db=db_dep):
    if user["role"] == "admin":
        raise HTTPException(403, "Administrators cannot deactivate themselves.")
    change(
        db,
        "users",
        {"_id": user["_id"]},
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
    return change(
        db, "users", {"_id": user["_id"]}, {"preferences": data.model_dump()}
    )["preferences"]


def send_link(cfg, db, user, kind):
    if not cfg.smtp_host or not cfg.smtp_from:
        raise HTTPException(503, "Account email delivery requires SMTP configuration.")
    if not user:
        return
    token = secrets.token_urlsafe(40)
    insert(
        db,
        "password_reset_tokens",
        {
            "owner": user["_id"],
            "token_hash": digest(token),
            "kind": kind,
            "email": user["email"],
            "version": user["auth_version"],
            "expires_at": now() + timedelta(minutes=15),
            "used": False,
        },
    )
    msg = EmailMessage()
    msg["To"], msg["From"] = user["email"], cfg.smtp_from
    msg["Subject"] = (
        "Agro-Detector account verification"
        if kind == "verify-account"
        else "Agro-Detector password reset"
    )
    msg.set_content(
        f"Open this link within 15 minutes. If you did not request it, ignore this email.\n{cfg.frontend_url}/{kind}#token={token}"
    )
    try:
        smtp(cfg, msg)
    except (OSError, smtplib.SMTPException):
        raise HTTPException(503, "Email service unavailable.")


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
def forgot(data: s.Recovery, request: Request, db=db_dep):
    limit(request, "recovery", 4, 600)
    send_link(
        request.app.state.settings,
        db,
        db.users.find_one({"email": data.email, "status": "Active"}),
        "reset-password",
    )
    return {"ok": True}


@router.post("/auth/reset-password")
def reset(data: s.Reset, request: Request, db=db_dep):
    limit(request, "reset", 6)
    replace_password(db, consume(db, data.token, "reset-password"), data.password)
    return {"ok": True}


@router.post("/auth/request-verification")
def verification(request: Request, user=auth, db=db_dep):
    limit(request, "verify", 4, 600)
    send_link(request.app.state.settings, db, user, "verify-account")
    return {"ok": True}


@router.post("/auth/verify")
def verify(data: s.Verify, request: Request, db=db_dep):
    limit(request, "verify-link", 10)
    user = consume(db, data.token, "verify-account")
    change(
        db, "users", {"_id": user["_id"], "email": user["email"]}, {"verified": True}
    )
    return {"ok": True}
