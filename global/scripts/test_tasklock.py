#!/usr/bin/env python3
"""Tests for the JSON task registry (run: python3 global/scripts/test_tasklock.py)."""
import datetime as dt
import importlib.util
import json
import os
import shutil
import subprocess
import sys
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
        with self.assertRaises(SystemExit):
            tl.load(reg_dir)
        claim = types.SimpleNamespace(registry=reg_dir, task_id="T1",
                                      file=["a.md"], owner="tester", ttl_hours=24)
        with self.assertRaises(SystemExit):
            tl.cmd_claim(claim)
        self.assertFalse(os.path.exists(reg_dir + ".lock"))

    def test_directory_registry_status_exits_cleanly(self):
        reg_dir = os.path.join(self.tmp, "dir_registry")
        os.makedirs(reg_dir)
        r = subprocess.run(
            [sys.executable, os.path.join(HERE, "tasklock.py"), "--registry", reg_dir, "status"],
            capture_output=True, text=True,
        )
        self.assertNotEqual(r.returncode, 0)
        self.assertNotIn("IsADirectoryError", r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        self.assertIn("ERROR: registry not found:", r.stderr)


PRE_EXISTING_TASK = {
    "id": "P1", "project": "demo", "role": "dev", "owner": "alice",
    "contributors": [], "scope": "existing task", "files": ["x.md"],
    "status": "open", "created": "2026-12-01T00:00:00+00:00",
    "updated": "2026-12-01T00:00:00+00:00",
}


class TasklockDefaultStoreTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.repo = os.path.join(self.tmp, "repo")
        self.wt = os.path.join(self.tmp, "wt2")
        os.makedirs(os.path.join(self.repo, "indexes"))
        self.tracked = os.path.join(self.repo, "indexes", "tasks.json")
        with open(self.tracked, "w") as f:
            json.dump({"schema_version": 1, "tasks": [PRE_EXISTING_TASK], "locks": []}, f, indent=2)
            f.write("\n")
        subprocess.run(["git", "init", "-q"], cwd=self.repo, check=True)
        subprocess.run(["git", "config", "user.email", "t@example.com"], cwd=self.repo, check=True)
        subprocess.run(["git", "config", "user.name", "Tester"], cwd=self.repo, check=True)
        subprocess.run(["git", "add", "."], cwd=self.repo, check=True)
        subprocess.run(["git", "commit", "-q", "-m", "init"], cwd=self.repo, check=True)
        subprocess.run(["git", "worktree", "add", "-q", "-b", "wt2", self.wt], cwd=self.repo, check=True)
        self.tasklock_py = os.path.join(HERE, "tasklock.py")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def run_tl(self, cwd, *args):
        return subprocess.run(
            [sys.executable, self.tasklock_py, *args],
            cwd=cwd, capture_output=True, text=True,
        )

    def test_status_readonly_and_merges_tracked_tasks(self):
        store = os.path.join(self.repo, ".git", "tasklocks.json")
        self.assertFalse(os.path.exists(store))
        self.assertFalse(os.path.exists(store + ".lock"))

        r = self.run_tl(self.wt, "status")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertFalse(os.path.exists(store))
        self.assertFalse(os.path.exists(store + ".lock"))
        self.assertIn("Tasks (1):", r.stdout)
        self.assertIn("P1", r.stdout)
        self.assertIn("open", r.stdout)
        st = subprocess.run(["git", "status", "--porcelain"], cwd=self.wt, capture_output=True, text=True)
        self.assertEqual(st.stdout, "")

        # Overlay updates override matching IDs and append new IDs.
        self.assertEqual(self.run_tl(self.repo, "claim", "T_NEW", "--file", "a.md", "--owner", "bob").returncode, 0)
        self.assertEqual(self.run_tl(self.wt, "set-status", "P1", "in_progress").returncode, 0)
        r2 = self.run_tl(self.wt, "status")
        self.assertEqual(r2.returncode, 0, r2.stderr)
        self.assertIn("Tasks (2):", r2.stdout)
        self.assertIn("Locks (1):", r2.stdout)
        p1_lines = [line for line in r2.stdout.splitlines() if line.strip().startswith("P1 ")]
        self.assertEqual(len(p1_lines), 1)
        self.assertIn("in_progress", p1_lines[0])
        self.assertIn("T_NEW", r2.stdout)

    def test_set_status_on_tracked_task_uses_overlay_and_keeps_tracked_clean(self):
        wt_tracked = os.path.join(self.wt, "indexes", "tasks.json")
        with open(self.tracked, "rb") as f:
            before_tracked = f.read()

        r = self.run_tl(self.wt, "set-status", "P1", "in_review")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("OK: P1 -> in_review", r.stdout)

        r_claim = self.run_tl(self.repo, "claim", "P1", "--file", "y.md", "--owner", "carol")
        self.assertEqual(r_claim.returncode, 0, r_claim.stderr)

        for p in (self.tracked, wt_tracked):
            with open(p, "rb") as f:
                self.assertEqual(f.read(), before_tracked)
        for d in (self.repo, self.wt):
            st = subprocess.run(["git", "status", "--porcelain"], cwd=d, capture_output=True, text=True)
            self.assertEqual(st.stdout, "")

        with open(os.path.join(self.repo, ".git", "tasklocks.json")) as f:
            overlay = json.load(f)
        p1 = next(t for t in overlay["tasks"] if t["id"] == "P1")
        self.assertEqual(p1["status"], "in_review")
        self.assertEqual(p1["project"], "demo")
        self.assertEqual(p1["files"], ["x.md", "y.md"])

    def test_worktrees_share_locks_and_keep_tracked_tasks_clean(self):
        with open(self.tracked) as f:
            before_tracked = f.read()

        r1 = self.run_tl(self.repo, "claim", "T1", "--file", "a.md", "--owner", "alice")
        self.assertEqual(r1.returncode, 0, r1.stderr)
        self.assertIn("LOCKED  a.md", r1.stdout)

        # Competing claim from linked worktree sees the lock and refuses.
        r2 = self.run_tl(self.wt, "claim", "T2", "--file", "a.md", "--owner", "bob")
        self.assertEqual(r2.returncode, 1, r2.stderr)
        self.assertIn("CLAIM REFUSED:", r2.stdout)

        # Neither worktree's tracked indexes/tasks.json nor working tree is dirtied.
        for d in (self.repo, self.wt):
            st = subprocess.run(["git", "status", "--porcelain"], cwd=d, capture_output=True, text=True)
            self.assertEqual(st.stdout, "")
        with open(self.tracked) as f:
            self.assertEqual(f.read(), before_tracked)

        # Releasing from one worktree allows the other to claim; set-status done cleans up.
        r3 = self.run_tl(self.wt, "release", "T1")
        self.assertEqual(r3.returncode, 0, r3.stderr)
        r4 = self.run_tl(self.wt, "claim", "T2", "--file", "a.md", "--owner", "bob")
        self.assertEqual(r4.returncode, 0, r4.stderr)
        r5 = self.run_tl(self.repo, "set-status", "T2", "done")
        self.assertEqual(r5.returncode, 0, r5.stderr)

    def test_nongit_fallback_creates_tasklocks_json(self):
        plain = os.path.join(self.tmp, "plain")
        os.makedirs(plain)
        store = os.path.join(plain, "tasklocks.json")
        r = self.run_tl(plain, "status")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertFalse(os.path.exists(store))
        self.assertFalse(os.path.exists(store + ".lock"))
        r2 = self.run_tl(plain, "claim", "T1", "--file", "a.md", "--owner", "alice")
        self.assertEqual(r2.returncode, 0, r2.stderr)
        self.assertTrue(os.path.isfile(store))

    def test_subdir_invocation_shares_default_store(self):
        repo_sub = os.path.join(self.repo, "a", "b")
        wt_sub = os.path.join(self.wt, "a", "b")
        os.makedirs(repo_sub)
        os.makedirs(wt_sub)
        store = os.path.join(self.repo, ".git", "tasklocks.json")

        r1 = self.run_tl(repo_sub, "claim", "T1", "--file", "a.md", "--owner", "alice")
        self.assertEqual(r1.returncode, 0, r1.stderr)
        self.assertTrue(os.path.isfile(store))
        self.assertFalse(os.path.exists(os.path.join(repo_sub, "tasklocks.json")))

        r2 = self.run_tl(wt_sub, "claim", "T2", "--file", "a.md", "--owner", "bob")
        self.assertEqual(r2.returncode, 1, r2.stderr)
        self.assertIn("CLAIM REFUSED:", r2.stdout)

        r3 = self.run_tl(wt_sub, "status")
        self.assertEqual(r3.returncode, 0, r3.stderr)
        self.assertIn("T1", r3.stdout)
        self.assertIn("a.md", r3.stdout)

        self.assertEqual(self.run_tl(wt_sub, "release", "T1").returncode, 0)
        r4 = self.run_tl(repo_sub, "status")
        self.assertEqual(r4.returncode, 0, r4.stderr)
        self.assertIn("Locks (0):", r4.stdout)

    def test_newer_tracked_task_wins_over_stale_overlay(self):
        # Seed P1 into tasklocks.json via set-status.
        r = self.run_tl(self.wt, "set-status", "P1", "in_review")
        self.assertEqual(r.returncode, 0, r.stderr)

        # Update P1 in tracked indexes/tasks.json with a newer timestamp.
        newer = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=1)).isoformat(timespec="seconds")
        updated_task = dict(PRE_EXISTING_TASK, status="blocked", owner="dana",
                            files=["x.md", "z.md"], updated=newer)
        with open(self.tracked, "w") as f:
            json.dump({"schema_version": 1, "tasks": [updated_task], "locks": []}, f, indent=2)
            f.write("\n")

        r_st = self.run_tl(self.repo, "status")
        self.assertEqual(r_st.returncode, 0, r_st.stderr)
        p1_lines = [line for line in r_st.stdout.splitlines() if line.strip().startswith("P1 ")]
        self.assertEqual(len(p1_lines), 1)
        self.assertIn("blocked", p1_lines[0])
        self.assertIn("owner=dana", p1_lines[0])
        self.assertIn("files=2", p1_lines[0])

        # Verify _get_or_seed_task also refreshes stale overlay before claim updates it,
        # and equal/unparseable timestamps fall back to the overlay entry.
        older_overlay = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=2)).isoformat(timespec="seconds")
        newer_tracked = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)).isoformat(timespec="seconds")
        store = os.path.join(self.repo, ".git", "tasklocks.json")
        with open(store, "w") as f:
            json.dump({"tasks": [dict(PRE_EXISTING_TASK, status="in_review", updated=older_overlay)],
                       "locks": []}, f)
        with open(self.tracked, "w") as f:
            json.dump({"schema_version": 1,
                       "tasks": [dict(PRE_EXISTING_TASK, status="blocked", owner="dana",
                                      files=["x.md", "z.md"], updated=newer_tracked)],
                       "locks": []}, f)
        r_claim = self.run_tl(self.repo, "claim", "P1", "--file", "w.md", "--owner", "eve")
        self.assertEqual(r_claim.returncode, 0, r_claim.stderr)
        with open(store) as f:
            overlay = json.load(f)
        p1 = next(t for t in overlay["tasks"] if t["id"] == "P1")
        self.assertEqual(p1["files"], ["x.md", "z.md", "w.md"])
        self.assertEqual(p1["status"], "blocked")

        # Equal or unparseable timestamps keep the overlay entry.
        with open(store, "w") as f:
            json.dump({"tasks": [dict(PRE_EXISTING_TASK, status="in_review", owner="olivia",
                                      updated="not-a-timestamp")],
                       "locks": []}, f)
        r_eq = self.run_tl(self.repo, "status")
        self.assertEqual(r_eq.returncode, 0, r_eq.stderr)
        p1_eq = [line for line in r_eq.stdout.splitlines() if line.strip().startswith("P1 ")][0]
        self.assertIn("in_review", p1_eq)
        self.assertIn("owner=olivia", p1_eq)


if __name__ == "__main__":
    unittest.main()
