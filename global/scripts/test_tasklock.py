#!/usr/bin/env python3
"""Tests for the JSON task registry (run: python3 global/scripts/test_tasklock.py)."""
import importlib.util
import json
import os
import shutil
import tempfile
import types
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("tasklock", os.path.join(HERE, "tasklock.py"))
tl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tl)

EMPTY = {"schema_version": 1, "tasks": [], "locks": []}


class TasklockJsonTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.registry = os.path.join(self.tmp, "tasks.json")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write_json(self, data):
        with open(self.registry, "w") as f:
            json.dump(data, f, indent=2)

    def read_json(self):
        with open(self.registry) as f:
            return json.load(f)

    def read_text(self):
        with open(self.registry) as f:
            return f.read()

    def test_claim_then_release(self):
        self.write_json(EMPTY)
        claim = types.SimpleNamespace(registry=self.registry, task_id="T1",
                                      file=["a.md", "b.md"], owner="tester", ttl_hours=24)
        self.assertEqual(tl.cmd_claim(claim), 0)
        data = self.read_json()
        self.assertEqual(len(data["locks"]), 2)
        self.assertEqual(data["tasks"][0]["id"], "T1")

        release = types.SimpleNamespace(registry=self.registry, task_id="T1", file=None)
        self.assertEqual(tl.cmd_release(release), 0)
        data = self.read_json()
        self.assertEqual(data["locks"], [])
        self.assertEqual([t["id"] for t in data["tasks"]], ["T1"])

    def test_missing_registry_errors(self):
        with self.assertRaises(SystemExit):
            tl.load(self.registry)
        claim = types.SimpleNamespace(registry=self.registry, task_id="T1",
                                      file=["a.md"], owner="tester", ttl_hours=24)
        with self.assertRaises(SystemExit):
            tl.cmd_claim(claim)

    def test_missing_registry_parent_errors_cleanly(self):
        nested = os.path.join(self.tmp, "no", "such", "tasks.json")
        claim = types.SimpleNamespace(registry=nested, task_id="T1",
                                      file=["a.md"], owner="tester", ttl_hours=24)
        with self.assertRaises(SystemExit):
            tl.cmd_claim(claim)

    def test_invalid_json_errors(self):
        with open(self.registry, "w") as f:
            f.write('{"tasks": [}')
        with self.assertRaises(SystemExit):
            tl.load(self.registry)

    def test_malformed_entries_error(self):
        for bad in ({"tasks": [None], "locks": []},
                    {"tasks": [], "locks": ["x"]},
                    {"tasks": [{"name": "no-id"}], "locks": []},
                    {"tasks": [{"id": "T1"}], "locks": []}):
            with open(self.registry, "w") as f:
                json.dump(bad, f)
            with self.assertRaises(SystemExit):
                tl.load(self.registry)

    def test_nonfinite_exponent_error(self):
        with open(self.registry, "w") as f:
            f.write('{"schema_version": 1, "tasks": [], "locks": [], "x": 1e999}')
        with self.assertRaises(SystemExit):
            tl.load(self.registry)

    def test_nonstandard_json_constants_error(self):
        with open(self.registry, "w") as f:
            f.write('{"schema_version": 1, "tasks": [], "locks": [], "x": NaN}')
        with self.assertRaises(SystemExit):
            tl.load(self.registry)

    def test_noop_save_leaves_file_unchanged(self):
        self.write_json(EMPTY)
        before = self.read_text()
        data = tl.load(self.registry)
        tl.save(self.registry, data)
        self.assertEqual(self.read_text(), before)

    def test_naive_or_invalid_expires_errors_cleanly(self):
        for bad_exp in ("2026-12-01T00:00:00", "not-a-timestamp"):
            self.write_json({
                "schema_version": 1,
                "tasks": [],
                "locks": [{"path": "a.md", "task": "T1", "owner": "o",
                           "acquired": "2026-12-01T00:00:00+00:00", "expires": bad_exp}],
            })
            with self.assertRaises(SystemExit):
                tl.load(self.registry)

    def test_missing_registry_does_not_create_lock_file(self):
        claim = types.SimpleNamespace(registry=self.registry, task_id="T1",
                                      file=["a.md"], owner="tester", ttl_hours=24)
        with self.assertRaises(SystemExit):
            tl.cmd_claim(claim)
        self.assertFalse(os.path.exists(self.registry + ".lock"))

    def test_directory_registry_rejected_without_creating_lock_file(self):
        reg_dir = os.path.join(self.tmp, "dir_registry")
        os.makedirs(reg_dir)
        claim = types.SimpleNamespace(registry=reg_dir, task_id="T1",
                                      file=["a.md"], owner="tester", ttl_hours=24)
        with self.assertRaises(SystemExit):
            tl.cmd_claim(claim)
        self.assertFalse(os.path.exists(reg_dir + ".lock"))


if __name__ == "__main__":
    unittest.main()
