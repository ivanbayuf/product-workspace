"""Task-ID validation utilities for the repository's ROLE-NNN convention."""

import re

TASK_ID_PATTERN: str = r"^[A-Z]{2,12}-[0-9]{3,6}$"

_TASK_ID_RE = re.compile(TASK_ID_PATTERN)


def is_valid_task_id(value: object) -> bool:
    """Return True if value is a str matching TASK_ID_PATTERN; never raises."""
    return isinstance(value, str) and _TASK_ID_RE.fullmatch(value) is not None


def parse_task_id(value: object) -> tuple[str, int]:
    """Split a task ID into (role, sequence), e.g. "DEV-001" -> ("DEV", 1).

    Raises:
        ValueError: if value is not a valid task ID (including non-str input).
    """
    if not isinstance(value, str) or not is_valid_task_id(value):
        raise ValueError(f"invalid task ID: {value!r}")
    role, sequence = value.split("-")
    return role, int(sequence)
