"""Tests for sign-up, login, logout, and protected endpoints. Run from the backend folder with:  pytest

Every test account uses an @test.example email, and they're all deleted after each test.
"""
import pytest
from fastapi.testclient import TestClient

import auth
from db import get_connection
from main import app

PASSWORD = "dark-skies-2026"


@pytest.fixture(autouse=True)
def clean_up():
    auth.reset_login_limits()
    yield
    auth.reset_login_limits()
    with get_connection() as conn:
        conn.execute("DELETE FROM users WHERE email LIKE '%%@test.example'")  # sessions are deleted with them


def new_client():
    """A fresh browser: its own cookie jar."""
    return TestClient(app)


def sign_up(client, email="star@test.example", password=PASSWORD, name="Star"):
    return client.post("/api/auth/signup", json={"email": email, "password": password, "display_name": name})


def test_signup_logs_you_in_with_an_httponly_cookie():
    browser = new_client()
    response = sign_up(browser)
    assert response.status_code == 201
    assert response.json()["email"] == "star@test.example"
    cookie = response.headers["set-cookie"]
    assert cookie.startswith("session=") and "HttpOnly" in cookie and "SameSite=lax" in cookie
    assert browser.get("/api/auth/me").json()["display_name"] == "Star"


def test_passwords_and_session_tokens_are_never_stored_as_plain_text():
    browser = new_client()
    sign_up(browser)
    token = browser.cookies.get("session")
    with get_connection() as conn:
        user = conn.execute("SELECT password_hash FROM users WHERE email = 'star@test.example'").fetchone()
        saved_tokens = [r["token_hash"] for r in conn.execute("SELECT token_hash FROM sessions").fetchall()]
    assert user["password_hash"] != PASSWORD
    assert user["password_hash"].startswith("$2b$")          # a bcrypt hash
    assert token not in saved_tokens
    assert auth.hash_token(token) in saved_tokens            # only the SHA-256 hash is saved


def test_same_email_cannot_sign_up_twice_even_with_different_capitals():
    assert sign_up(new_client()).status_code == 201
    assert sign_up(new_client(), email="STAR@Test.Example").status_code == 409


def test_signup_rejects_bad_email_and_short_password():
    assert sign_up(new_client(), email="not-an-email").status_code == 422
    assert sign_up(new_client(), password="short").status_code == 422


def test_login_works_with_the_right_password_only():
    sign_up(new_client())
    browser = new_client()
    wrong = browser.post("/api/auth/login", json={"email": "star@test.example", "password": "wrong-password"})
    assert wrong.status_code == 401
    right = browser.post("/api/auth/login", json={"email": "Star@test.example", "password": PASSWORD})
    assert right.status_code == 200
    assert browser.get("/api/auth/me").status_code == 200


def test_unknown_email_gets_the_same_message_as_a_wrong_password():
    sign_up(new_client())
    unknown = new_client().post("/api/auth/login", json={"email": "nobody@test.example", "password": PASSWORD})
    wrong = new_client().post("/api/auth/login", json={"email": "star@test.example", "password": "wrong-password"})
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json()["detail"] == wrong.json()["detail"]


def test_protected_endpoint_needs_a_valid_session():
    assert new_client().get("/api/auth/me").status_code == 401
    faker = new_client()
    faker.cookies.set("session", "made-up-token")
    assert faker.get("/api/auth/me").status_code == 401


def test_logout_ends_the_session_on_the_server():
    browser = new_client()
    sign_up(browser)
    old_token = browser.cookies.get("session")
    assert browser.post("/api/auth/logout").status_code == 200
    copycat = new_client()
    copycat.cookies.set("session", old_token)             # even a stolen copy of the cookie stops working
    assert copycat.get("/api/auth/me").status_code == 401


def test_login_is_blocked_after_5_wrong_passwords():
    sign_up(new_client())
    browser = new_client()
    for _ in range(5):
        browser.post("/api/auth/login", json={"email": "star@test.example", "password": "wrong-password"})
    blocked = browser.post("/api/auth/login", json={"email": "star@test.example", "password": PASSWORD})
    assert blocked.status_code == 429                      # even the right password waits 15 minutes


def test_common_and_easy_passwords_are_refused():
    for weak in ("password1", "password123", "sunshine2026", "aaaaaaaa"):
        response = sign_up(new_client(), password=weak)
        assert response.status_code == 422, weak
        assert "too common" in response.text or "repeated" in response.text
    assert sign_up(new_client(), email="johnsmith@test.example", password="johnsmith-rocks").status_code == 422
    assert sign_up(new_client(), password="dark-skies-2026").status_code == 201   # a good passphrase works
