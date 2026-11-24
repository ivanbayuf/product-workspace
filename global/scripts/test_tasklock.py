#!/usr/bin/env python3
"""Tests for tasklock.py's stdlib YAML subset (run: python3 global/scripts/test_tasklock.py)."""
import importlib.util
import os
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("tasklock", os.path.join(HERE, "tasklock.py"))
tl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tl)


class TasklockYamlTest(unittest.TestCase):
    def setUp(self):
        fd, self.path = tempfile.mkstemp(suffix=".yaml")
        os.close(fd)

    def tearDown(self):
        if os.path.exists(self.path):
            os.unlink(self.path)

    def write(self, text):
        with open(self.path, "w") as f:
            f.write(text)

    def read(self):
        with open(self.path) as f:
            return f.read()

    def test_quotes_and_colons(self):
        self.write(
            'schema_version: 1\n'
            'tasks:\n'
            '  - id: "A: 1"\n'
            "    scope: 'x # y'\n"
            '    created: 2026-11-23T00:00:00+00:00\n'
            'locks: []\n'
        )
        task = tl.load(self.path)["tasks"][0]
        self.assertEqual(task["id"], "A: 1")
        self.assertEqual(task["scope"], "x # y")
        self.assertEqual(task["created"], "2026-11-23T00:00:00+00:00")

    def test_empty_lists(self):
        self.write("schema_version: 1\ntasks: []\nlocks: []\n")
        data = tl.load(self.path)
        self.assertEqual(data["tasks"], [])
        self.assertEqual(data["locks"], [])
        self.write(
            "schema_version: 1\n"
            "tasks:\n"
            "  - id: T\n"
            "    contributors: []\n"
            "    files:\n"
            "      - a.md\n"
            "locks: []\n"
        )
        task = tl.load(self.path)["tasks"][0]
        self.assertEqual(task["contributors"], [])
        self.assertEqual(task["files"], ["a.md"])

    def test_comments_preserved_on_rewrite(self):
        self.write(
            "# header line\n"
            "schema_version: 1\n"
            "\n"
            "tasks: []\n"
            "# Example entry:\n"
            "#   - id: UX-014\n"
            "locks: []\n"
            "# Example lock:\n"
        )
        data = tl.load(self.path)
        data["tasks"].append({"id": "T1", "files": ["a.md"]})
        tl.save(self.path, data)
        text = self.read()
        self.assertIn("# header line", text)
        self.assertIn("# Example entry:", text)
        self.assertIn("# Example lock:", text)
        self.assertEqual(text.count("# Example entry:"), 1)
        reloaded = tl.load(self.path)["tasks"][0]
        self.assertEqual(reloaded["id"], "T1")
        self.assertEqual(reloaded["files"], ["a.md"])

    def test_timestamps_and_colons_unquoted(self):
        self.write(
            "schema_version: 1\n"
            "tasks:\n"
            "  - id: T\n"
            "    created: 2026-11-23T00:00:00+00:00\n"
            "    url: a:b\n"
            "locks: []\n"
        )
        task = tl.load(self.path)["tasks"][0]
        self.assertEqual(task["created"], "2026-11-23T00:00:00+00:00")
        self.assertEqual(task["url"], "a:b")

    def test_inline_comment_stripped(self):
        self.write(
            "schema_version: 1\n"
            "tasks:\n"
            "  - id: T\n"
            "    owner: Alice # assigned\n"
            "    scope: 'a # b' # trailing\n"
            "locks: []\n"
        )
        task = tl.load(self.path)["tasks"][0]
        self.assertEqual(task["owner"], "Alice")
        self.assertEqual(task["scope"], "a # b")

    def test_unsupported_structure_aborts(self):
        self.write("schema_version: 1\ntasks: []\nlocks: []\nmetadata:\n  owner: x\n")
        with self.assertRaises(SystemExit):
            tl.load(self.path)

    def test_unknown_top_level_key_aborts(self):
        self.write("schema_version: 1\ntasks: []\nlocks: []\nmetadata: value\n")
        with self.assertRaises(SystemExit):
            tl.load(self.path)

    def test_escaped_quote_comment(self):
        self.write(
            "schema_version: 1\n"
            "tasks:\n"
            "  - id: T\n"
            '    owner: "Alice \\" # assigned"\n'
            "locks: []\n"
        )
        self.assertEqual(tl.load(self.path)["tasks"][0]["owner"], 'Alice " # assigned')

    def test_noop_save_is_verbatim(self):
        original = "# header\nschema_version: 1\ntasks: []\nlocks: []\n"
        self.write(original)
        tl.save(self.path, tl.load(self.path))
        self.assertEqual(self.read(), original)


if __name__ == "__main__":
    unittest.main()
