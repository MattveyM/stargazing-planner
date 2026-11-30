"""Tests for seasonal road closures and the cleanup job. Run from the backend folder with:  pytest"""
from datetime import date, datetime, timedelta, timezone

from db import get_connection
from jobs import cleanup
from rankings import rank_sites, road_open


def test_road_open_checks_the_month():
    assert road_open(date(2026, 8, 1), 7, 9) is True       # Sunrise in August: open
    assert road_open(date(2026, 11, 28), 7, 9) is False    # Sunrise in November: closed
    assert road_open(date(2026, 1, 5), 11, 3) is True      # a winter-only road (Nov-Mar) in January
    assert road_open(date(2026, 6, 5), 11, 3) is False
    assert road_open(date(2026, 11, 28), None, None) is True   # no season saved = open all year


def test_closed_roads_go_to_the_bottom_even_with_a_great_score():
    rows = [
        {"id": 1, "name": "Sunrise", "score": 95, "open_from_month": 7, "open_to_month": 9},
        {"id": 2, "name": "Year-round spot", "score": 60, "open_from_month": None, "open_to_month": None},
    ]
    drive = {1: {"minutes": 60, "miles": 50, "estimated": True}, 2: {"minutes": 60, "miles": 50, "estimated": True}}
    ranked = rank_sites(rows, drive, 120, night=date(2026, 11, 28))
    assert [s["name"] for s in ranked] == ["Year-round spot", "Sunrise"]
    assert ranked[1]["road_open"] is False


def test_cleanup_deletes_old_forecasts_and_keeps_recent_ones():
    old = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0) - timedelta(days=10)
    recent = old + timedelta(days=9)   # 1 day ago
    with get_connection() as conn:
        for hour in (old, recent):
            conn.execute(
                "INSERT INTO forecasts (site_id, forecast_hour, cloud_total) VALUES (1, %s, 50) "
                "ON CONFLICT (site_id, forecast_hour) DO NOTHING",
                (hour,),
            )
    try:
        result = cleanup.run()
        with get_connection() as conn:
            hours = {r["forecast_hour"] for r in conn.execute(
                "SELECT forecast_hour FROM forecasts WHERE site_id = 1 AND forecast_hour IN (%s, %s)", (old, recent)
            ).fetchall()}
        assert result["forecasts_deleted"] >= 1
        assert old not in hours and recent in hours
    finally:
        with get_connection() as conn:
            conn.execute("DELETE FROM forecasts WHERE site_id = 1 AND forecast_hour = %s", (recent,))
