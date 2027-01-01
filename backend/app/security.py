import hashlib
import secrets
import time
from collections import defaultdict, deque
from datetime import timedelta
from threading import Lock

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, HTTPException, Request, Response

from .database import database, insert, now, oid

hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_urlsafe(32))
COOKIE = "agro_access"
windows = defaultdict(deque)
lock = Lock()


def limit(request, scope, maximum, seconds=60):
    key = (request.client.host if request.client else "unknown", scope)
    with lock:
        t = time.monotonic()
        if len(windows) > 5000:
            for old in list(windows):
                if windows[old] and windows[old][-1] < t - 3600:
                    del windows[old]
        events = windows[key]
        while events and events[0] <= t - seconds:
            events.popleft()
        if len(events) >= maximum:
            raise HTTPException(429, "Please wait before trying again.")
        events.append(t)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def check_password(user, password):
    try:
        valid = hasher.verify(user["password_hash"] if user else dummy, password)
    except (VerificationError, InvalidHashError):
        valid = False
    if not valid or not user:
        raise HTTPException(401, "Invalid credentials.")


def issue(request, response, db, user, remember=False):
    cfg = request.app.state.settings
    expiry = now() + timedelta(minutes=cfg.access_token_expire_minutes)
    row = insert(
        db,
        "user_sessions",
        {
            "owner": user["_id"],
            "expires_at": expiry,
            "revoked": False,
            "version": user.get("auth_version", 0),
        },
    )
    token = jwt.encode(
        {
            "sub": str(user["_id"]),
            "sid": str(row["_id"]),
            "iat": now(),
            "exp": expiry,
            "iss": "agro-detector",
        },
        cfg.jwt_secret_key.get_secret_value(),
        algorithm=cfg.jwt_algorithm,
    )
    response.set_cookie(
        COOKIE,
        token,
        path="/api",
        httponly=True,
        secure=cfg.app_env == "production",
        samesite="strict",
        max_age=cfg.access_token_expire_minutes * 60 if remember else None,
    )


db_dep = Depends(database)


def identity(request: Request, db=db_dep):
    cfg = request.app.state.settings
    try:
        claims = jwt.decode(
            request.cookies.get(COOKIE, ""),
            cfg.jwt_secret_key.get_secret_value(),
            algorithms=[cfg.jwt_algorithm],
            issuer="agro-detector",
            options={"require": ["sub", "exp", "iat", "sid"]},
        )
    except jwt.PyJWTError:
        raise HTTPException(401, "Sign in required.")
    owner = oid(claims["sub"])
    session = db.user_sessions.find_one(
        {
            "_id": oid(claims["sid"]),
            "owner": owner,
            "revoked": False,
            "expires_at": {"$gt": now()},
        }
    )
    if session:
        actor = db.users.find_one(
            {"_id": owner, "status": "Active", "auth_version": session["version"]}
        )
        if actor:
            request.state.session = session["_id"]
            return actor
    raise HTTPException(401, "Session expired. Sign in again.")


authenticated = Depends(identity)


def admin(user=authenticated):
    if user["role"] != "admin":
        raise HTTPException(403, "Administrator access required.")
    return user


def revoke(db, user):
    db.user_sessions.update_many(
        {"owner": user["_id"]}, {"$set": {"revoked": True, "updated_at": now()}}
    )


def clear(response: Response):
    response.delete_cookie(COOKIE, path="/api", httponly=True, samesite="strict")
