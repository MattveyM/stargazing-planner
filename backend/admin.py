"""Admin endpoints (Week 9): add, edit, and delete sites.

Security (from Expert Meeting 2): hiding the Admin link in React is NOT protection, because anyone can
call the API directly. So every endpoint here checks on the server that the logged-in user is an admin.
Normal users get 403 Forbidden; people who aren't logged in get 401.
"""
from fastapi import APIRouter, Depends, HTTPException, Response
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field, model_validator

from auth import current_user
from db import get_connection
from models import Site

router = APIRouter(prefix="/api/admin", tags=["admin"])

SITE_FIELDS = ("name", "region", "state", "latitude", "longitude", "elevation_ft", "bortle",
               "road_access", "open_from_month", "open_to_month", "notes")
RETURNING = "RETURNING id, " + ", ".join(SITE_FIELDS)


def require_admin(user: dict = Depends(current_user)) -> dict:
    if not user["is_admin"]:
        raise HTTPException(status_code=403, detail="Admins only.")
    return user


class SiteForm(BaseModel):
    """What an admin sends to add or edit a site. Pydantic rejects bad values with a 422."""
    name: str = Field(min_length=2, max_length=120)
    region: str = Field(min_length=2, max_length=80)
    state: str = Field(pattern="^(WA|OR)$")
    latitude: float = Field(ge=41.5, le=49.5)       # Washington and Oregon
    longitude: float = Field(ge=-125.0, le=-110.0)
    elevation_ft: int | None = Field(default=None, ge=-300, le=15000)
    bortle: int = Field(ge=1, le=9)
    road_access: str = Field(pattern="^(Year-round|Seasonal)$")
    open_from_month: int | None = Field(default=None, ge=1, le=12)
    open_to_month: int | None = Field(default=None, ge=1, le=12)
    notes: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def season_makes_sense(self):
        if (self.open_from_month is None) != (self.open_to_month is None):
            raise ValueError("give both open months, or neither")
        if self.road_access == "Year-round" and self.open_from_month is not None:
            raise ValueError("a year-round road can't have open months")
        return self


def _values(form: SiteForm) -> tuple:
    data = form.model_dump()
    data["name"] = data["name"].strip()
    data["notes"] = (data["notes"] or "").strip() or None
    return tuple(data[f] for f in SITE_FIELDS)


@router.post("/sites", response_model=Site, status_code=201)
def create_site(form: SiteForm, admin: dict = Depends(require_admin)):
    with get_connection() as conn:
        try:
            return conn.execute(
                f"INSERT INTO sites ({', '.join(SITE_FIELDS)}) VALUES ({', '.join(['%s'] * len(SITE_FIELDS))}) {RETURNING}",
                _values(form),
            ).fetchone()
        except UniqueViolation:
            raise HTTPException(status_code=409, detail="A site with that name already exists.")


@router.put("/sites/{site_id}", response_model=Site)
def update_site(site_id: int, form: SiteForm, admin: dict = Depends(require_admin)):
    with get_connection() as conn:
        try:
            site = conn.execute(
                f"UPDATE sites SET {', '.join(f + ' = %s' for f in SITE_FIELDS)} WHERE id = %s {RETURNING}",
                (*_values(form), site_id),
            ).fetchone()
        except UniqueViolation:
            raise HTTPException(status_code=409, detail="A site with that name already exists.")
    if site is None:
        raise HTTPException(status_code=404, detail="Site not found")
    return site


@router.delete("/sites/{site_id}", status_code=204)
def delete_site(site_id: int, admin: dict = Depends(require_admin)):
    """Also deletes that site's forecasts, scores, and favorites. Shared trips stay, without a site."""
    with get_connection() as conn:
        deleted = conn.execute("DELETE FROM sites WHERE id = %s RETURNING id", (site_id,)).fetchone()
    if deleted is None:
        raise HTTPException(status_code=404, detail="Site not found")
    return Response(status_code=204)
