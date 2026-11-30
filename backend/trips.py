"""Shareable trip links (Week 8).

A logged-in user saves a site + night as a trip and gets a short random code. Anyone with the link
(/trips/<code>) can see the trip, without logging in. The public view leaves out the creator's email
and starting location, since that could show roughly where they live.
"""
import secrets

from fastapi import APIRouter, Depends, HTTPException
from psycopg.errors import UniqueViolation

from auth import current_user
from db import get_connection
from models import SharedTrip, TripCreate, TripSummary
from rankings import road_open

router = APIRouter(prefix="/api/trips", tags=["trips"])

SITE_FIELDS = ("id, name, region, state, latitude, longitude, elevation_ft, bortle, road_access, "
               "open_from_month, open_to_month, notes")


def new_share_code() -> str:
    return secrets.token_urlsafe(6)  # 8 random letters/numbers, too many to guess


@router.post("", response_model=TripSummary, status_code=201)
def create_trip(trip: TripCreate, user: dict = Depends(current_user)):
    with get_connection() as conn:
        site = conn.execute("SELECT name FROM sites WHERE id = %s", (trip.site_id,)).fetchone()
        if site is None:
            raise HTTPException(status_code=404, detail="Site not found")
        name = f"{site['name']} on {trip.night.strftime('%a, %b')} {trip.night.day}"
        for _ in range(5):   # a repeated code is extremely unlikely, but try again if it happens
            try:
                with conn.transaction():
                    return conn.execute(
                        """
                        INSERT INTO trips (user_id, share_code, name, start_latitude, start_longitude,
                                           max_drive_minutes, site_id, night)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                        RETURNING share_code, name, site_id, night, created_at
                        """,
                        (user["id"], new_share_code(), name, trip.start_latitude, trip.start_longitude,
                         trip.max_drive_minutes, trip.site_id, trip.night),
                    ).fetchone()
            except UniqueViolation:
                continue
    raise HTTPException(status_code=500, detail="Couldn't make a share link. Try again.")


@router.get("", response_model=list[TripSummary])
def my_trips(user: dict = Depends(current_user)):
    with get_connection() as conn:
        return conn.execute(
            "SELECT share_code, name, site_id, night, created_at FROM trips "
            "WHERE user_id = %s ORDER BY created_at DESC",
            (user["id"],),
        ).fetchall()


@router.get("/{share_code}", response_model=SharedTrip)
def get_shared_trip(share_code: str):
    """Public: anyone with the link can see it."""
    with get_connection() as conn:
        trip = conn.execute(
            """
            SELECT t.share_code, t.name, t.site_id, t.night,
                   COALESCE(u.display_name, 'A fellow stargazer') AS shared_by
            FROM trips t JOIN users u ON u.id = t.user_id
            WHERE t.share_code = %s
            """,
            (share_code,),
        ).fetchone()
        if trip is None:
            raise HTTPException(status_code=404, detail="That trip link doesn't exist.")
        site = score = None
        if trip["site_id"] is not None:
            site = conn.execute(f"SELECT {SITE_FIELDS} FROM sites WHERE id = %s", (trip["site_id"],)).fetchone()
            score = conn.execute(
                """
                SELECT night, score, cloud_score, moon_score, darkness_score, light_score,
                       dark_start, dark_end, dark_hours, moon_percent, avg_cloud, predicted_on
                FROM predictions WHERE site_id = %s AND night = %s
                ORDER BY predicted_on DESC LIMIT 1
                """,
                (trip["site_id"], trip["night"]),
            ).fetchone()
    is_open = road_open(trip["night"], site["open_from_month"], site["open_to_month"]) if site else True
    return {**trip, "site": site, "score": score, "road_open": is_open}


@router.delete("/{share_code}")
def delete_trip(share_code: str, user: dict = Depends(current_user)):
    """Only the person who made the trip can delete it."""
    with get_connection() as conn:
        deleted = conn.execute(
            "DELETE FROM trips WHERE share_code = %s AND user_id = %s RETURNING share_code",
            (share_code, user["id"]),
        ).fetchone()
    if deleted is None:
        raise HTTPException(status_code=404, detail="Trip not found")
    return {"deleted": share_code}
