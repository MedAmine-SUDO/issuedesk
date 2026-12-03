"""Local account recovery. Requires filesystem access. Stop the app first."""

import argparse
import getpass
import os
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from issuedesk.security import hash_password  # noqa: E402


def reset_owner(database: Path, email: str, password: str):
    if not database.is_file():
        raise ValueError("Database does not exist; check the data directory")
    if not 12 <= len(password) <= 256:
        raise ValueError("Password must contain 12–256 characters")
    with sqlite3.connect(database) as db:
        row = db.execute("SELECT id FROM users WHERE email=?", (email.strip().lower(),)).fetchone()
        if not row:
            raise ValueError("Owner account not found")
        db.execute("UPDATE users SET password_hash=? WHERE id=?", (hash_password(password), row[0]))
        db.execute("DELETE FROM sessions WHERE user_id=?", (row[0],))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=Path(os.environ.get("ISSUEDESK_DATA_DIR", ".data")))
    args = parser.parse_args()
    email = input("Owner email: ")
    password = getpass.getpass("New password (12–256 characters): ")
    if password != getpass.getpass("Confirm new password: "):
        raise SystemExit("Passwords do not match; nothing changed")
    try:
        reset_owner(args.data_dir / "issuedesk.sqlite3", email, password)
    except ValueError as error:
        raise SystemExit(str(error)) from error
    print("Password updated. All owner sessions revoked.")


if __name__ == "__main__":
    main()
