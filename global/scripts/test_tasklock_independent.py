#!/usr/bin/env python3
"""Independent test suite for global/scripts/tasklock.py (DEV-002).

Written without reading test_tasklock.py. unittest + stdlib only,
temp dirs, no network. Run: python3 global/scripts/test_tasklock_independent.py
"""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
TASKLOCK = os.path.join(HERE, "tasklock.py")
sys.path.insert(0, HERE)
import tasklock  # noqa: E402


def run_cli(*args):
    """Run the CLI. args: (subcommand..., registry_path). --registry goes
    first, before the subcommand, per argparse's layout."""
    cmd, registry = args[:-1], args[-1]
    return subprocess.run(
        [sys.executable, TASKLOCK, "--registry", registry, *cmd],
        capture_output=True, text=True,
    )


def valid_registry():
    return {"tasks": [], "locks": []}


class TempRegistryCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.registry = os.path.join(self.tmp.name, "tasks.json")

    def write_registry(self, data):
        with open(self.registry, "w") as f:
            json.dump(data, f)

    def read_registry(self):
        with open(self.registry) as f:
            return json.load(f)


class TestClaimReleaseRoundTrip(TempRegistryCase):
    def test_claim_then_release_round_trip(self):
        self.write_registry(valid_registry())
        r = run_cli("claim", "DEV-010", "--file", "a/b.py",
                    "--owner", "tester", self.registry)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("LOCKED  a/b.py", r.stdout)
        self.assertIn("OK: claim recorded for task DEV-010", r.stdout)
        data = self.read_registry()
        self.assertEqual(len(data["locks"]), 1)
        self.assertEqual(data["locks"][0]["path"], "a/b.py")
        self.assertEqual(data["locks"][0]["task"], "DEV-010")
        self.assertEqual(data["locks"][0]["owner"], "tester")
        self.assertEqual(len(data["tasks"]), 1)
        self.assertEqual(data["tasks"][0]["id"], "DEV-010")
        self.assertIn("a/b.py", data["tasks"][0]["files"])

        r = run_cli("release", "DEV-010", self.registry)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("RELEASED 1 lock(s)", r.stdout)
        data = self.read_registry()
        self.assertEqual(data["locks"], [])
        self.assertEqual(len(data["tasks"]), 1)

    def test_release_is_idempotent(self):
        self.write_registry(valid_registry())
        r = run_cli("release", "DEV-010", self.registry)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("NOTE: no locks held", r.stdout)


class TestMissingRegistry(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

    def assert_clean_error(self, result):
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr)
        self.assertTrue(result.stderr.strip(), "expected an error message")

    def test_claim_missing_registry(self):
        missing = os.path.join(self.tmp.name, "nope.json")
        self.assert_clean_error(
            run_cli("claim", "T1", "--file", "f.py", "--owner", "o",
                    "--registry", missing))

    def test_status_missing_registry(self):
        missing = os.path.join(self.tmp.name, "nope.json")
        self.assert_clean_error(run_cli("status", "--registry", missing))


class TestInvalidJSON(TempRegistryCase):
    def assert_clean_error(self, result):
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr)
        self.assertTrue(result.stderr.strip(), "expected an error message")

    def test_garbage_file(self):
        with open(self.registry, "w") as f:
            f.write("{not json at all")
        self.assert_clean_error(run_cli("status", self.registry))

    def test_top_level_not_object(self):
        with open(self.registry, "w") as f:
            f.write('["a", "b"]')
        self.assert_clean_error(run_cli("status", self.registry))


class TestRegistryValidation(TempRegistryCase):
    def assert_clean_error(self, result, message):
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr)
        self.assertIn(message, result.stderr)

    def test_tasks_must_be_list(self):
        self.write_registry({"tasks": {"a": 1}, "locks": []})
        self.assert_clean_error(
            run_cli("status", self.registry),
            "tasks must be a list")

    def test_locks_must_be_list(self):
        self.write_registry({"tasks": [], "locks": "nope"})
        self.assert_clean_error(
            run_cli("status", self.registry),
            "locks must be a list")

    def test_missing_keys_get_defaults_and_file_stays_valid_json(self):
        self.write_registry({"tasks": []})
        tasklock._SNAPSHOT.clear()
        data = tasklock.load(self.registry)
        self.assertEqual(data["locks"], [])
        self.assertEqual(data["tasks"], [])


class TestNoOpSave(TempRegistryCase):
    def test_noop_save_leaves_bytes_unchanged(self):
        self.write_registry(valid_registry())
        with open(self.registry) as f:
            before = f.read()
        tasklock._SNAPSHOT.clear()
        data = tasklock.load(self.registry)
        tasklock.save(self.registry, data)
        with open(self.registry) as f:
            after = f.read()
        self.assertEqual(before, after)
        self.assertFalse(os.path.exists(self.registry + ".tmp"))

    def test_real_change_does_write(self):
        self.write_registry(valid_registry())
        tasklock._SNAPSHOT.clear()
        data = tasklock.load(self.registry)
        data["tasks"].append({"id": "T1"})
        tasklock.save(self.registry, data)
        self.assertEqual(self.read_registry()["tasks"][0]["id"], "T1")

    def test_load_save_round_trip_is_byte_identical(self):
        self.write_registry({"tasks": [{"id": "A", "status": "open",
                                        "owner": "x", "files": []}],
                             "locks": []})
        with open(self.registry) as f:
            before = f.read()
        tasklock._SNAPSHOT.clear()
        tasklock.save(self.registry, tasklock.load(self.registry))
        with open(self.registry) as f:
            after = f.read()
        self.assertEqual(before, after)

    def test_registry_file_is_json(self):
        self.write_registry(valid_registry())
        tasklock._SNAPSHOT.clear()
        data = tasklock.load(self.registry)
        tasklock.save(self.registry, data)
        with open(self.registry) as f:
            parsed = json.load(f)
        self.assertEqual(parsed, data)


if __name__ == "__main__":
    unittest.main()
