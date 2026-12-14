"""Set a new password for an account (for when you forget it). Run from the backend folder:
    python reset_password.py you@example.com
"""
import sys
from getpass import getpass

from auth import hash_password
from db import get_connection
from passwords import password_problem

if len(sys.argv) != 2:
    sys.exit("Usage: python reset_password.py <email of an existing account>")

email = sys.argv[1].strip().lower()
new = getpass("New password (it won't show as you type): ")
if new != getpass("Type it again: "):
    sys.exit("The two passwords didn't match. Nothing changed.")
problem = password_problem(new, email)
if len(new) < 8 or problem:
    sys.exit(problem or "Use at least 8 characters. Nothing changed.")

with get_connection() as conn:
    row = conn.execute("UPDATE users SET password_hash = %s WHERE email = %s RETURNING id",
                       (hash_password(new), email)).fetchone()
    if row:
        conn.execute("DELETE FROM sessions WHERE user_id = %s", (row["id"],))
print(f"Password changed for {email}. You can log in now." if row else f"No account with the email {email}.")