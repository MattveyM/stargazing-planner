"""Tests for favorite sites. Run from the backend folder with:  pytest"""
import pytest
from fastapi.testclient import TestClient

import auth
from db import get_connection
from main import app


@pytest.fixture(autouse=True)
def clean_up():
    auth.reset_login_limits()
    yield
    with get_connection() as conn:
        conn.execute("DELETE FROM users WHERE email LIKE '%%@test.example'")  # their favorites go with them


def logged_in(email="fav@test.example"):
    browser = TestClient(app)
    browser.post("/api/auth/signup", json={"email": email, "password": "dark-skies-2026"})
    return browser


def test_favorites_need_login():
    stranger = TestClient(app)
    assert stranger.get("/api/favorites").status_code == 401
    assert stranger.put("/api/favorites/1").status_code == 401


def test_save_list_and_remove_a_favorite():
    browser = logged_in()
    assert browser.put("/api/favorites/1").status_code == 200
    assert browser.put("/api/favorites/1").status_code == 200       # saving twice is fine
    saved = browser.get("/api/favorites").json()
    assert [site["id"] for site in saved] == [1]                     # and it's only saved once
    assert browser.delete("/api/favorites/1").status_code == 200
    assert browser.get("/api/favorites").json() == []


def test_cannot_favorite_a_site_that_does_not_exist():
    assert logged_in().put("/api/favorites/999999").status_code == 404


def test_each_user_only_sees_their_own_favorites():
    alice = logged_in("alice@test.example")
    bob = logged_in("bob@test.example")
    alice.put("/api/favorites/1")
    assert bob.get("/api/favorites").json() == []
