"""Tests for taskid; stdlib unittest, also runnable via pytest."""

import unittest

import taskid

VALID_TASK_IDS = ["DEV-001", "UX-014", "PRODUCT-12345"]

INVALID_TASK_IDS = [
    "",
    "ux-014",
    "U-1",
    "DEV-1",
    "DEV-00123456",
    " DEV-001",
    "DEV-001 extra",
    "DEV-001\n",
    "DEV-001\nEVIL-001",
    None,
    123,
]


class TaskIdTests(unittest.TestCase):
    def test_is_valid_task_id_accepts_valid(self) -> None:
        for value in VALID_TASK_IDS:
            with self.subTest(value=value):
                self.assertIs(taskid.is_valid_task_id(value), True)

    def test_is_valid_task_id_rejects_invalid(self) -> None:
        for value in INVALID_TASK_IDS:
            with self.subTest(value=value):
                self.assertIs(taskid.is_valid_task_id(value), False)

    def test_parse_task_id_valid(self) -> None:
        cases = {
            "DEV-001": ("DEV", 1),
            "UX-014": ("UX", 14),
            "PRODUCT-12345": ("PRODUCT", 12345),
        }
        for value, expected in cases.items():
            with self.subTest(value=value):
                self.assertEqual(taskid.parse_task_id(value), expected)

    def test_parse_task_id_rejects_invalid(self) -> None:
        for value in INVALID_TASK_IDS:
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    taskid.parse_task_id(value)

    def test_task_id_pattern_contract(self) -> None:
        self.assertEqual(taskid.TASK_ID_PATTERN, r"^[A-Z]{2,12}-[0-9]{3,6}$")


if __name__ == "__main__":
    unittest.main()
