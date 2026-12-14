"""Give an existing account admin rights (there's no button for this on purpose).

Run from the backend folder:  python make_admin.py you@example.com
"""
import sys

from db import get_connection

if len(sys.argv) != 2:
    sys.exit("Usage: python make_admin.py <email of an existing account>")

email = sys.argv[1].strip().lower()
with get_connection() as conn:
    row = conn.execute("UPDATE users SET is_admin = TRUE WHERE email = %s RETURNING email", (email,)).fetchone()
print(f"{row['email']} is now an admin. Log out and back in to see the Admin page." if row else f"No account with the email {email}.")
