"""Create a private full backup. Stop the app before running for file/DB consistency."""

import argparse
import hashlib
import json
import sqlite3
import tempfile
import zipfile
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4


def create_backup(data_dir: Path, output_dir: Path) -> Path:
    source = data_dir / "issuedesk.sqlite3"
    if not source.is_file():
        raise ValueError(f"No IssueDesk database at {source}")
    output_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    archive = output_dir / f"issuedesk-{stamp}-{uuid4().hex[:6]}.zip"
    with tempfile.TemporaryDirectory() as temp:
        snapshot = Path(temp) / "issuedesk.sqlite3"
        with closing(sqlite3.connect(f"{source.resolve().as_uri()}?mode=ro", uri=True)) as db:
            with closing(sqlite3.connect(snapshot)) as target:
                db.backup(target)
                result = target.execute("PRAGMA integrity_check").fetchone()[0]
                if result != "ok":
                    raise ValueError(
                        "Database integrity check failed; preserve original data and investigate"
                    )
                target.execute("DELETE FROM sessions")
                target.commit()
                target.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
            bundle.write(snapshot, "issuedesk.sqlite3")
            for file in (data_dir / "uploads").glob("*"):
                if file.is_file() and not file.is_symlink():
                    bundle.write(file, f"uploads/{file.name}")
            bundle.writestr(
                "backup.json",
                json.dumps(
                    {
                        "schema_version": 1,
                        "created_at": stamp,
                        "sessions": "revoked",
                        "requires": "IssueDesk schema v1",
                        "consistency": "Stop application before backup",
                    }
                ),
            )
    with archive.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    archive.with_suffix(".zip.sha256").write_text(f"{digest}  {archive.name}\n")
    archive.chmod(0o600)
    return archive


def main():
    import os

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=Path(os.environ.get("ISSUEDESK_DATA_DIR", ".data")))
    parser.add_argument("--output-dir", type=Path, default=Path("backups"))
    args = parser.parse_args()
    print(create_backup(args.data_dir, args.output_dir))


if __name__ == "__main__":
    main()
