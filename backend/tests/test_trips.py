"""Tests for shareable trip links. Run from the backend folder with:  pytest"""
from datetime import datetime

import pytest
from fastapi.testclient import TestClient

import auth
from astronomy import LOCAL_TZ
from db import get_connection
from main import app

TONIGHT = datetime.now(LOCAL_TZ).date().isoformat()
TRIP = {"site_id": 21, "night": TONIGHT, "start_latitude": 47.76, "start_longitude": -122.21, "max_drive_minutes": 240}


@pytest.fixture(autouse=True)
def clean_up():
    auth.reset_login_limits()
    yield
    with get_connection() as conn:
        conn.execute("DELETE FROM users WHERE email LIKE '%%@test.example'")  # their trips go with them


def logged_in(email="trip@test.example", name="John"):
    browser = TestClient(app)
    browser.post("/api/auth/signup", json={"email": email, "password": "dark-skies-2026", "display_name": name})
    return browser


def test_making_a_trip_needs_login():
    assert TestClient(app).post("/api/trips", json=TRIP).status_code == 401


def test_anyone_with_the_link_can_see_the_trip_but_not_private_details():
    code = logged_in().post("/api/trips", json=TRIP).json()["share_code"]
    response = TestClient(app).get(f"/api/trips/{code}")      # a different person, not logged in
    assert response.status_code == 200
    trip = response.json()
    assert trip["site"]["id"] == 21 and trip["night"] == TONIGHT and trip["shared_by"] == "John"
    assert "start_latitude" not in trip and "trip@test.example" not in response.text


def test_share_codes_are_random_and_unknown_codes_are_404():
    browser = logged_in()
    first = browser.post("/api/trips", json=TRIP).json()["share_code"]
    second = browser.post("/api/trips", json=TRIP).json()["share_code"]
    assert first != second and len(first) == 8
    assert TestClient(app).get("/api/trips/not-a-code").status_code == 404


def test_only_the_owner_can_delete_a_trip():
    owner = logged_in("owner@test.example")
    code = owner.post("/api/trips", json=TRIP).json()["share_code"]
    assert logged_in("other@test.example").delete(f"/api/trips/{code}").status_code == 404
    assert owner.delete(f"/api/trips/{code}").status_code == 200
    assert TestClient(app).get(f"/api/trips/{code}").status_code == 404
