"""Tests for the admin endpoints. Run from the backend folder with:  pytest

The most important ones check that the server blocks normal users (Expert Meeting 2):
hiding the Admin link in React isn't enough, because anyone can call the API directly.
"""
import pytest
from fastapi.testclient import TestClient

import auth
from db import get_connection
from main import app

NEW_SITE = {
    "name": "Test Dark Site", "region": "Test Region", "state": "WA", "latitude": 47.5, "longitude": -121.0,
    "elevation_ft": 3000, "bortle": 2, "road_access": "Seasonal", "open_from_month": 6, "open_to_month": 10,
    "notes": "Made by a test",
}


@pytest.fixture(autouse=True)
def clean_up():
    auth.reset_login_limits()
    yield
    with get_connection() as conn:
        conn.execute("DELETE FROM sites WHERE name LIKE 'Test %%'")
        conn.execute("DELETE FROM users WHERE email LIKE '%%@test.example'")


def logged_in(email, admin=False):
    browser = TestClient(app)
    browser.post("/api/auth/signup", json={"email": email, "password": "dark-skies-2026"})
    if admin:
        with get_connection() as conn:
            conn.execute("UPDATE users SET is_admin = TRUE WHERE email = %s", (email,))
    return browser


def test_normal_users_are_blocked_by_the_server():
    user = logged_in("user@test.example")
    assert user.post("/api/admin/sites", json=NEW_SITE).status_code == 403
    assert user.put("/api/admin/sites/1", json=NEW_SITE).status_code == 403
    assert user.delete("/api/admin/sites/1").status_code == 403
    assert TestClient(app).post("/api/admin/sites", json=NEW_SITE).status_code == 401   # not logged in


def test_admin_can_add_edit_and_delete_a_site():
    admin = logged_in("admin@test.example", admin=True)
    created = admin.post("/api/admin/sites", json=NEW_SITE)
    assert created.status_code == 201
    site_id = created.json()["id"]
    assert TestClient(app).get(f"/api/sites/{site_id}").json()["name"] == "Test Dark Site"   # visible to everyone

    edited = admin.put(f"/api/admin/sites/{site_id}", json={**NEW_SITE, "bortle": 3, "notes": "Edited"})
    assert edited.status_code == 200 and edited.json()["bortle"] == 3

    assert admin.delete(f"/api/admin/sites/{site_id}").status_code == 204
    assert TestClient(app).get(f"/api/sites/{site_id}").status_code == 404


def test_bad_site_data_is_rejected():
    admin = logged_in("admin@test.example", admin=True)
    assert admin.post("/api/admin/sites", json={**NEW_SITE, "bortle": 10}).status_code == 422
    assert admin.post("/api/admin/sites", json={**NEW_SITE, "state": "CA"}).status_code == 422
    assert admin.post("/api/admin/sites", json={**NEW_SITE, "open_to_month": None}).status_code == 422  # only one month
    assert admin.post("/api/admin/sites", json={**NEW_SITE, "name": "Hurricane Ridge"}).status_code == 409  # duplicate


def test_editing_or_deleting_a_missing_site_is_404():
    admin = logged_in("admin@test.example", admin=True)
    assert admin.put("/api/admin/sites/999999", json=NEW_SITE).status_code == 404
    assert admin.delete("/api/admin/sites/999999").status_code == 404
