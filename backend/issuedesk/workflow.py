"""How tickets move between statuses, and what Done requires."""

import re

# Allowed next statuses from each status (staying put is always allowed).
FLOW = {
    "inbox": ("backlog", "planned", "cancelled"),
    "backlog": ("planned", "in_progress", "cancelled"),
    "planned": ("backlog", "in_progress", "cancelled"),
    "in_progress": ("planned", "verification", "cancelled"),
    "verification": ("in_progress", "done", "cancelled"),
    "done": ("in_progress",),
    "cancelled": ("backlog",),
}
CHECK = re.compile(r"^\[( |x|!)\] ", re.M)


def marks(steps: str) -> list[str]:
    return CHECK.findall(steps or "")


def done_blocker(steps: str) -> str | None:
    """Why Done is not allowed yet, or None when every check passed."""
    found = marks(steps)
    if not found:
        return "Add a test checklist before marking this done"
    if "!" in found:
        return "A check failed: fix it and test again before marking done"
    if " " in found:
        return "Tick every check before marking done"
    return None


def next_status(previous: str, wanted: str, steps: str) -> str:
    """Validate a move. Returns the status to save, or raises ValueError."""
    if wanted != previous and wanted not in FLOW[previous]:
        raise ValueError(
            f"A ticket can't move from {previous.replace('_', ' ')} to {wanted.replace('_', ' ')}"
        )
    if wanted == "done" and previous != "done":
        blocker = done_blocker(steps)
        if blocker:
            raise ValueError(blocker)
    # A failed check sends work under verification back to in progress.
    if wanted == "verification" and "!" in marks(steps):
        return "in_progress"
    return wanted
