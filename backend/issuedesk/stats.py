"""Delivery statistics: evidence about how work flows, derived only from recorded data.

Every number is computed from issues, status_changes, comments, attachments and milestones.
Nothing is estimated; metrics without enough data return None instead of a guess.
"""

import re
import uuid
from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta
from statistics import median

OPEN = ("inbox", "backlog", "planned", "in_progress", "verification")
STATUS_RE = re.compile(r"status: (\w+) → (\w+)")


def parse(stamp):
    return datetime.fromisoformat(stamp)


def hours(start, end):
    return round((parse(end) - parse(start)).total_seconds() / 3600, 2)


def summary(values):
    if not values:
        return None
    ordered = sorted(values)
    p90 = ordered[min(len(ordered) - 1, int(round(0.9 * (len(ordered) - 1))))]
    return {
        "count": len(ordered),
        "median": round(median(ordered), 2),
        "p90": round(p90, 2),
        "min": round(ordered[0], 2),
        "max": round(ordered[-1], 2),
    }


def backfill(db):
    """Rebuild status history for issues created before transitions were recorded."""
    missing = db.execute(
        "SELECT id,status,created_at FROM issues WHERE id NOT IN (SELECT DISTINCT issue_id FROM status_changes)"
    ).fetchall()
    for issue in missing:
        moves = [
            (m.group(1), m.group(2), row["created_at"])
            for row in db.execute(
                "SELECT detail,created_at FROM activity WHERE issue_id=? ORDER BY created_at", (issue["id"],)
            )
            if (m := STATUS_RE.search(row["detail"]))
        ]
        first = moves[0][0] if moves else issue["status"]
        rows = [(None, first, issue["created_at"]), *moves]
        db.executemany(
            "INSERT INTO status_changes VALUES(?,?,?,?,?)",
            [(uuid.uuid4().hex, issue["id"], a, b, at) for a, b, at in rows],
        )


def record(db, issue_id, from_status, to_status, stamp):
    db.execute(
        "INSERT INTO status_changes VALUES(?,?,?,?,?)",
        (uuid.uuid4().hex, issue_id, from_status, to_status, stamp),
    )


def week_start(stamp):
    day = parse(stamp).date()
    return (day - timedelta(days=day.weekday())).isoformat()


def compute(db, workspace_id, project_id=None, days=None):
    now = datetime.now(UTC)
    since = (now - timedelta(days=days)).isoformat() if days else None
    issues = [
        dict(r)
        for r in db.execute(
            """SELECT i.*,p.name AS project_name,p.prefix FROM issues i JOIN projects p ON i.project_id=p.id
            WHERE p.workspace_id=? AND (? IS NULL OR p.id=?)""",
            (workspace_id, project_id, project_id),
        )
    ]
    ids = [i["id"] for i in issues]
    history = defaultdict(list)
    comments, attachments = Counter(), Counter()
    if ids:
        marks = ",".join("?" for _ in ids)
        for r in db.execute(
            f"SELECT * FROM status_changes WHERE issue_id IN ({marks}) ORDER BY created_at", ids
        ):
            history[r["issue_id"]].append(dict(r))
        for r in db.execute(
            f"SELECT issue_id,COUNT(*) n FROM comments WHERE issue_id IN ({marks}) GROUP BY issue_id", ids
        ):
            comments[r["issue_id"]] = r["n"]
        for r in db.execute(
            f"SELECT issue_id,COUNT(*) n FROM attachments WHERE issue_id IN ({marks}) GROUP BY issue_id", ids
        ):
            attachments[r["issue_id"]] = r["n"]

    def in_window(stamp):
        return since is None or stamp >= since

    rows, cycle, lead, response, reopened = [], [], [], [], 0
    time_in = defaultdict(list)
    weekly = defaultdict(lambda: {"created": 0, "done": 0})
    for issue in issues:
        moves = history[issue["id"]]
        done_at = next((m["created_at"] for m in reversed(moves) if m["to_status"] == "done"), None)
        if issue["status"] != "done":
            done_at = None
        started = next((m["created_at"] for m in moves if m["to_status"] == "in_progress"), None)
        triaged = next((m["created_at"] for m in moves if m["from_status"] == "inbox"), None)
        reopens = sum(1 for m in moves if m["from_status"] == "done" and m["to_status"] != "done")
        for current, following in zip(moves, [*moves[1:], None], strict=True):
            end = following["created_at"] if following else now.isoformat()
            if current["to_status"] in OPEN:
                time_in[current["to_status"]].append(hours(current["created_at"], end))
        if in_window(issue["created_at"]):
            weekly[week_start(issue["created_at"])]["created"] += 1
        if done_at and in_window(done_at):
            weekly[week_start(done_at)]["done"] += 1
            cycle.append(hours(issue["created_at"], done_at))
            if started:
                lead.append(hours(started, done_at))
            reopened += 1 if reopens else 0
        if triaged and in_window(triaged):
            response.append(hours(issue["created_at"], triaged))
        rows.append(
            {
                "key": f"{issue['prefix']}-{issue['number']}",
                "project": issue["project_name"],
                "title": issue["title"],
                "type": issue["type"],
                "priority": issue["priority"],
                "severity": issue["severity"],
                "status": issue["status"],
                "created_at": issue["created_at"],
                "started_at": started or "",
                "done_at": done_at or "",
                "cycle_hours": hours(issue["created_at"], done_at) if done_at else "",
                "reopens": reopens,
                "comments": comments[issue["id"]],
                "attachments": attachments[issue["id"]],
                "has_verification": bool(issue["verification"].strip() or "[x] " in issue["steps"]),
            }
        )

    window = [r for r in rows if in_window(r["created_at"]) or (r["done_at"] and in_window(r["done_at"]))]
    done = [r for r in window if r["done_at"] and in_window(r["done_at"])]
    open_rows = [r for r in rows if r["status"] in OPEN]
    open_bugs_age = [hours(r["created_at"], now.isoformat()) / 24 for r in open_rows if r["type"] == "bug"]
    bugs = [r for r in window if r["type"] == "bug"]
    by_project = defaultdict(lambda: {"created": 0, "done": 0, "open": 0})
    for r in rows:
        if in_window(r["created_at"]):
            by_project[r["project"]]["created"] += 1
        if r["done_at"] and in_window(r["done_at"]):
            by_project[r["project"]]["done"] += 1
        if r["status"] in OPEN:
            by_project[r["project"]]["open"] += 1

    milestones = []
    for m in db.execute(
        """SELECT m.* FROM milestones m JOIN projects p ON m.project_id=p.id
        WHERE p.workspace_id=? AND (? IS NULL OR p.id=?)""",
        (workspace_id, project_id, project_id),
    ):
        scoped = [i for i in issues if i["milestone_id"] == m["id"]]
        finished = [
            r for r, i in zip(rows, issues, strict=True) if i["milestone_id"] == m["id"] and r["done_at"]
        ]
        last = max((r["done_at"] for r in finished), default=None)
        complete = bool(scoped) and len(finished) == len(scoped)
        on_time = None
        if complete and m["due_date"]:
            on_time = last[:10] <= m["due_date"]
        milestones.append(
            {
                "name": m["name"],
                "due_date": m["due_date"],
                "total": len(scoped),
                "done": len(finished),
                "completed_at": last if complete else None,
                "on_time": on_time,
            }
        )
    judged = [m for m in milestones if m["on_time"] is not None]

    def pct(part, whole):
        return round(100 * part / whole, 1) if whole else None

    return {
        "generated_at": now.isoformat(),
        "window_days": days,
        "project_id": project_id,
        "totals": {
            "created": sum(1 for r in rows if in_window(r["created_at"])),
            "done": len(done),
            "cancelled": sum(1 for r in window if r["status"] == "cancelled"),
            "open": len(open_rows),
            "comments": sum(r["comments"] for r in window),
            "attachments": sum(r["attachments"] for r in window),
        },
        "by_status": dict(Counter(r["status"] for r in rows)),
        "by_type": dict(Counter(r["type"] for r in window)),
        "by_priority": dict(Counter(r["priority"] for r in window)),
        "by_severity": dict(Counter(r["severity"] for r in bugs)),
        "cycle_time_hours": summary(cycle),
        "work_time_hours": summary(lead),
        "triage_time_hours": summary(response),
        "time_in_status_hours": {k: summary(v) for k, v in time_in.items()},
        "quality": {
            "verified_pct": pct(sum(r["has_verification"] for r in done), len(done)),
            "with_evidence_files_pct": pct(sum(1 for r in done if r["attachments"]), len(done)),
            "reopen_rate_pct": pct(reopened, len(done)),
            "bugs_fixed": sum(1 for r in done if r["type"] == "bug"),
            "regressions": sum(1 for r in bugs if r["reopens"]),
        },
        "open_bug_age_days": summary(open_bugs_age),
        "weekly": [{"week": k, **v} for k, v in sorted(weekly.items())],
        "by_project": [{"project": k, **v} for k, v in sorted(by_project.items())],
        "milestones": milestones,
        "milestones_on_time_pct": pct(sum(m["on_time"] for m in judged), len(judged)),
        "issues": rows,
    }
