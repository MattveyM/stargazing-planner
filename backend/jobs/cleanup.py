"""Delete data the app no longer needs (from the expert review: the forecasts table was growing forever).

- Forecasts for hours more than 3 days ago (scores were already made from them).
- Login sessions that have expired.
Predictions are kept on purpose: next quarter I compare them to the real weather to check accuracy.

Run from the backend folder:  python -m jobs.cleanup   (the scheduler also runs it every 6 hours)
"""
import logging

from db import get_connection

KEEP_FORECAST_DAYS = 3

log = logging.getLogger("cleanup")


def run() -> dict:
    with get_connection() as conn:
        forecasts = conn.execute(
            "DELETE FROM forecasts WHERE forecast_hour < NOW() - make_interval(days => %s)",
            (KEEP_FORECAST_DAYS,),
        ).rowcount
        sessions = conn.execute("DELETE FROM sessions WHERE expires_at <= NOW()").rowcount
    log.info("Cleanup done: %d old forecast rows and %d expired sessions deleted", forecasts, sessions)
    return {"forecasts_deleted": forecasts, "sessions_deleted": sessions}


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    run()
