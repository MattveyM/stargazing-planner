"""Password strength check for sign-up (from Expert Meeting 2: 8 characters alone still allows "password1").

A password is refused if:
- it's on the list of common passwords (common_passwords.txt, about 2,000 entries), or
- it's a common password with numbers or symbols added on the end ("password123", "sunshine!!"), or
- it contains the name part of the user's email ("john.smith@..." -> "johnsmith2026"), or
- it's one character repeated ("aaaaaaaa").
"""
import re
from functools import lru_cache
from pathlib import Path

LIST_FILE = Path(__file__).with_name("common_passwords.txt")
# Common words under 8 characters aren't in the file (they're already too short), but people add numbers to them
SHORT_COMMON_WORDS = {"letmein", "welcome", "monkey", "dragon", "qwerty", "summer", "winter", "shadow"}


@lru_cache(maxsize=1)
def common_passwords() -> frozenset[str]:
    lines = LIST_FILE.read_text().splitlines()
    return frozenset(line.strip() for line in lines if line.strip() and not line.startswith("#"))


def password_problem(password: str, email: str = "") -> str | None:
    """Return a sentence explaining what's wrong, or None if the password is OK."""
    lower = password.lower()
    base = re.sub(r"[\d\W_]+$", "", lower)  # "password123!" -> "password"
    if lower in common_passwords() or base in common_passwords() or base in SHORT_COMMON_WORDS:
        return "That password is too common. Try a longer phrase that's harder to guess."
    name = re.sub(r"[^a-z0-9]", "", email.split("@")[0].lower())
    if len(name) >= 4 and name in re.sub(r"[^a-z0-9]", "", lower):
        return "Your password can't contain your email name."
    if len(set(password)) == 1:
        return "Your password can't be one character repeated."
    return None
