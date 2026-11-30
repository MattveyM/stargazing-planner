"""Favorite sites (Week 8). Every endpoint here needs the user to be logged in."""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException

from astronomy import LOCAL_TZ
from auth import current_user
from db import get_connection
from models import FavoriteSite

router = APIRouter(prefix="/api/favorites", tags=["favorites"])


@router.get("", response_model=list[FavoriteSite])
def list_favorites(user: dict = Depends(current_user)):
    """The logged-in user's saved sites, newest first, with tonight's score."""
    tonight = datetime.now(LOCAL_TZ).date()
    with get_connection() as conn:
        return conn.execute(
            """
            SELECT s.id, s.name, s.region, s.state, s.latitude, s.longitude, s.elevation_ft, s.bortle,
                   s.road_access, s.open_from_month, s.open_to_month, s.notes,
                   f.created_at AS saved_at, p.score AS score_tonight
            FROM favorites f
            JOIN sites s ON s.id = f.site_id
            LEFT JOIN LATERAL (
                SELECT score FROM predictions
                WHERE site_id = s.id AND night = %s
                ORDER BY predicted_on DESC LIMIT 1
            ) p ON true
            WHERE f.user_id = %s
            ORDER BY f.created_at DESC
            """,
            (tonight, user["id"]),
        ).fetchall()


@router.put("/{site_id}")
def add_favorite(site_id: int, user: dict = Depends(current_user)):
    """Save a site. Saving it twice is fine (nothing changes)."""
    with get_connection() as conn:
        if conn.execute("SELECT 1 FROM sites WHERE id = %s", (site_id,)).fetchone() is None:
            raise HTTPException(status_code=404, detail="Site not found")
        conn.execute(
            "INSERT INTO favorites (user_id, site_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            (user["id"], site_id),
        )
    return {"site_id": site_id, "favorite": True}


@router.delete("/{site_id}")
def remove_favorite(site_id: int, user: dict = Depends(current_user)):
    """Un-save a site. Removing one that isn't saved is also fine."""
    with get_connection() as conn:
        conn.execute("DELETE FROM favorites WHERE user_id = %s AND site_id = %s", (user["id"], site_id))
    return {"site_id": site_id, "favorite": False}
