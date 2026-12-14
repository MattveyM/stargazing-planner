"""Accounts and login (Week 7).

How it works:
- Passwords are hashed with bcrypt before they're saved. The real password is never stored.
- Logging in creates a random session token. The browser gets it in an httpOnly cookie
  (JavaScript can't read it, so a malicious script can't steal it), and the database stores
  only a SHA-256 hash of the token.
- After 5 wrong passwords for the same email from the same computer, login is blocked for 15 minutes.
- Any endpoint can require login by adding:  user = Depends(current_user)
"""
import hashlib
import os
import re
import secrets
import time
from collections import defaultdict, deque

import bcrypt
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field, field_validator, model_validator

from db import get_connection
from passwords import password_problem

router = APIRouter(prefix="/api/auth", tags=["accounts"])

COOKIE_NAME = "session"
SESSION_DAYS = 7
# Locally the site runs on plain http, so the cookie can't require https yet.
# Set COOKIE_SECURE=true in the server settings once the app is online with https (Week 9).
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

MAX_FAILED_LOGINS = 5
LOCKOUT_SECONDS = 15 * 60
BCRYPT_MAX_BYTES = 72  # bcrypt only looks at the first 72 bytes of a password
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
WRONG_LOGIN = "Email or password is incorrect."  # same message either way, so nobody can test which emails exist

# A hash of a throwaway password. When someone logs in with an email that doesn't exist, we still
# check a password against this, so the answer takes as long as a real login (no timing hints).
_DUMMY_HASH = bcrypt.hashpw(b"not-a-real-password", bcrypt.gensalt()).decode()

# Failed login times, per "email|IP address" (kept in memory; resets when the server restarts)
_failed_logins: dict[str, deque] = defaultdict(deque)


# ---------- Request and response shapes ----------

def _clean_email(value: str) -> str:
    value = value.strip().lower()
    if not EMAIL_PATTERN.match(value):
        raise ValueError("enter a valid email address")
    return value


class SignupForm(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=8, description="At least 8 characters")
    display_name: str | None = Field(default=None, max_length=100)

    _email = field_validator("email")(_clean_email)

    @field_validator("password")
    @classmethod
    def fits_bcrypt(cls, value: str) -> str:
        if len(value.encode()) > BCRYPT_MAX_BYTES:
            raise ValueError("password is too long (72 bytes max)")
        return value

    @model_validator(mode="after")
    def not_too_easy(self):
        """Block common or easy-to-guess passwords (Week 10, from Expert Meeting 2)."""
        problem = password_problem(self.password, self.email)
        if problem:
            raise ValueError(problem)
        return self


class LoginForm(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(max_length=200)

    _email = field_validator("email")(_clean_email)


class User(BaseModel):
    id: int
    email: str
    display_name: str | None = None
    is_admin: bool


# ---------- Helpers ----------

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def check_password(password: str, password_hash: str) -> bool:
    data = password.encode()
    if len(data) > BCRYPT_MAX_BYTES:
        return False
    return bcrypt.checkpw(data, password_hash.encode())


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(conn, response: Response, user_id: int):
    """Make a new session: random token in the cookie, its hash in the database."""
    token = secrets.token_urlsafe(32)  # 256 random bits
    conn.execute(
        "INSERT INTO sessions (token_hash, user_id, expires_at) "
        "VALUES (%s, %s, NOW() + make_interval(days => %s))",
        (hash_token(token), user_id, SESSION_DAYS),
    )
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=SESSION_DAYS * 24 * 60 * 60,
        httponly=True,      # JavaScript can't read it
        secure=COOKIE_SECURE,
        samesite="lax",     # not sent when another site submits a form here
        path="/",
    )


def _limit_key(request: Request, email: str) -> str:
    ip = request.client.host if request.client else "unknown"
    return f"{email}|{ip}"


def _too_many_failures(key: str) -> bool:
    attempts = _failed_logins[key]
    now = time.monotonic()
    while attempts and now - attempts[0] > LOCKOUT_SECONDS:  # forget attempts older than 15 min
        attempts.popleft()
    return len(attempts) >= MAX_FAILED_LOGINS


def reset_login_limits():
    """Used by the tests to start fresh."""
    _failed_logins.clear()


def current_user(session: str | None = Cookie(default=None, alias=COOKIE_NAME)) -> dict:
    """Dependency for protected endpoints: returns the logged-in user, or answers 401."""
    if not session:
        raise HTTPException(status_code=401, detail="Please log in.")
    with get_connection() as conn:
        user = conn.execute(
            """
            SELECT u.id, u.email, u.display_name, u.is_admin
            FROM sessions s JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = %s AND s.expires_at > NOW()
            """,
            (hash_token(session),),
        ).fetchone()
    if user is None:
        raise HTTPException(status_code=401, detail="Your session ended. Please log in again.")
    return user


# ---------- Endpoints ----------

@router.post("/signup", response_model=User, status_code=status.HTTP_201_CREATED)
def signup(form: SignupForm, response: Response):
    """Create an account and log in."""
    display_name = (form.display_name or "").strip() or None
    with get_connection() as conn:
        try:
            user = conn.execute(
                "INSERT INTO users (email, password_hash, display_name) VALUES (%s, %s, %s) "
                "RETURNING id, email, display_name, is_admin",
                (form.email, hash_password(form.password), display_name),
            ).fetchone()
        except UniqueViolation:
            raise HTTPException(status_code=409, detail="An account with that email already exists.")
        start_session(conn, response, user["id"])
    return user


@router.post("/login", response_model=User)
def login(form: LoginForm, request: Request, response: Response):
    """Check the email and password, then start a session."""
    key = _limit_key(request, form.email)
    if _too_many_failures(key):
        raise HTTPException(status_code=429, detail="Too many failed attempts. Try again in 15 minutes.")

    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, email, display_name, is_admin, password_hash FROM users WHERE email = %s",
            (form.email,),
        ).fetchone()
        if row is None:
            check_password(form.password, _DUMMY_HASH)  # same work as a real check
            ok = False
        else:
            ok = check_password(form.password, row["password_hash"])

        if not ok:
            _failed_logins[key].append(time.monotonic())
            raise HTTPException(status_code=401, detail=WRONG_LOGIN)

        _failed_logins.pop(key, None)
        conn.execute("DELETE FROM sessions WHERE user_id = %s AND expires_at <= NOW()", (row["id"],))
        start_session(conn, response, row["id"])
    return {k: row[k] for k in ("id", "email", "display_name", "is_admin")}


@router.post("/logout")
def logout(response: Response, session: str | None = Cookie(default=None, alias=COOKIE_NAME)):
    """End the session on the server and remove the cookie."""
    if session:
        with get_connection() as conn:
            conn.execute("DELETE FROM sessions WHERE token_hash = %s", (hash_token(session),))
    response.delete_cookie(COOKIE_NAME, path="/", httponly=True, secure=COOKIE_SECURE, samesite="lax")
    return {"message": "Logged out"}


@router.get("/me", response_model=User)
def me(user: dict = Depends(current_user)):
    """The logged-in user (401 if not logged in). The React app calls this on page load."""
    return user
