What changed: The parser adds a final local-time pattern for Codex reset messages, after the existing UTC formats. The requested suite passed all 13 cases and 51 checks; direct checks on Bash 3.2 also confirmed the existing date and UTC formats, ordinal days, and 12 AM/PM handling.

**Must fix — lowercase AM/PM is not parsed:** `Dec 3rd, 2026 3:24 pm` returns no match, so the caller falls back to six hours. Make the AM/PM extraction handle lowercase input. The suite does not cover this case.

Not checked: Live Codex response behavior.

Safe to approve: no, because lowercase am/pm input fails and triggers the six-hour fallback.
