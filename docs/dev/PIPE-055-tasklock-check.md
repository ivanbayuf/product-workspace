# PIPE-055 Tasklock Check

**Verdict:** PRE-EXISTING ON MAIN (unrelated to PIPE-055).

`TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json` fails identically in both the pristine main checkout (`/home/ubuntu/product-workspace`) and the PIPE-055 worktree (`/home/ubuntu/code/worktrees/pipe-055-soul-guard-line`). Note: pytest requires `::` rather than `.` between class and method (`global/scripts/test_tasklock.py::TasklockDefaultStoreTest::test_nongit_fallback_creates_tasklocks_json`); passing `.` exited 4 (`ERROR: not found`). No source files were edited and `test_tasklock.py` was left untouched as out of PIPE-055 scope.

## 1. Pristine main checkout (`/home/ubuntu/product-workspace`)

Command:
`python3 -m pytest global/scripts/test_tasklock.py::TasklockDefaultStoreTest::test_nongit_fallback_creates_tasklocks_json -q`

Output (exit code 1):
```
F                                                                        [100%]
=================================== FAILURES ===================================
_____ TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json _____
global/scripts/test_tasklock.py:275: in test_nongit_fallback_creates_tasklocks_json
    self.assertTrue(os.path.isfile(store))
E   AssertionError: False is not true
=============================== warnings summary ===============================
../.hermes/installs/5f0a1ff4045d044e/environments/6bce28cda10e4c749e4df5b38b13608d/venv/lib/python3.14/site-packages/anyio/pytest_plugin.py:14
  /home/ubuntu/.hermes/installs/5f0a1ff4045d044e/environments/6bce28cda10e4c749e4df5b38b13608d/venv/lib/python3.14/site-packages/anyio/pytest_plugin.py:14: PytestRemovedIn10Warning: _pytest.python.CallSpec2 has been renamed to CallSpec.
  The CallSpec2 alias will be removed in pytest 10.
  Update imports to use CallSpec instead.
  See https://docs.pytest.org/en/stable/deprecations.html#callspec2-renamed
    from _pytest.python import CallSpec2

-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html
1 failed, 1 warning in 0.18s
```

## 2. Worktree (`/home/ubuntu/code/worktrees/pipe-055-soul-guard-line`)

Command:
`python3 -m pytest global/scripts/test_tasklock.py::TasklockDefaultStoreTest::test_nongit_fallback_creates_tasklocks_json -q`

Output (exit code 1):
```
F                                                                        [100%]
=================================== FAILURES ===================================
_____ TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json _____
global/scripts/test_tasklock.py:275: in test_nongit_fallback_creates_tasklocks_json
    self.assertTrue(os.path.isfile(store))
E   AssertionError: False is not true
=============================== warnings summary ===============================
../../../.hermes/installs/5f0a1ff4045d044e/environments/6bce28cda10e4c749e4df5b38b13608d/venv/lib/python3.14/site-packages/anyio/pytest_plugin.py:14
  /home/ubuntu/.hermes/installs/5f0a1ff4045d044e/environments/6bce28cda10e4c749e4df5b38b13608d/venv/lib/python3.14/site-packages/anyio/pytest_plugin.py:14: PytestRemovedIn10Warning: _pytest.python.CallSpec2 has been renamed to CallSpec.
  The CallSpec2 alias will be removed in pytest 10.
  Update imports to use CallSpec instead.
  See https://docs.pytest.org/en/stable/deprecations.html#callspec2-renamed
    from _pytest.python import CallSpec2

-- Docs: https://docs.pytest.org/en/stable/how-to/capture-warnings.html
1 failed, 1 warning in 0.18s
```

## 3. Soulgen render + check in worktree

Commands:
`python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check`
`python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check --check`

Output (exit code 0):
```
WROTE: /tmp/soulgen-check/orca/product/SOUL.md
WROTE: /tmp/soulgen-check/orca/ux/SOUL.md
WROTE: /tmp/soulgen-check/orca/ui/SOUL.md
WROTE: /tmp/soulgen-check/orca/dev/SOUL.md
WROTE: /tmp/soulgen-check/orca/to-do/SOUL.md
WROTE: /tmp/soulgen-check/orca/chat/SOUL.md
WROTE: /tmp/soulgen-check/hermes/default/SOUL.md
WROTE: /tmp/soulgen-check/hermes/general/SOUL.md
WROTE: /tmp/soulgen-check/hermes/portfolio/SOUL.md
WROTE: /tmp/soulgen-check/hermes/dadjoke/SOUL.md
WROTE: /tmp/soulgen-check/hermes/heartbreak/SOUL.md
WROTE: /tmp/soulgen-check/hermes/ielts/SOUL.md
WROTE: /tmp/soulgen-check/hermes/meeting-transcriber/SOUL.md
WROTE: /tmp/soulgen-check/hermes/todo/SOUL.md
OK: /tmp/soulgen-check/orca/product/SOUL.md
OK: /tmp/soulgen-check/orca/ux/SOUL.md
OK: /tmp/soulgen-check/orca/ui/SOUL.md
OK: /tmp/soulgen-check/orca/dev/SOUL.md
OK: /tmp/soulgen-check/orca/to-do/SOUL.md
OK: /tmp/soulgen-check/orca/chat/SOUL.md
OK: /tmp/soulgen-check/hermes/default/SOUL.md
OK: /tmp/soulgen-check/hermes/general/SOUL.md
OK: /tmp/soulgen-check/hermes/portfolio/SOUL.md
OK: /tmp/soulgen-check/hermes/dadjoke/SOUL.md
OK: /tmp/soulgen-check/hermes/heartbreak/SOUL.md
OK: /tmp/soulgen-check/hermes/ielts/SOUL.md
OK: /tmp/soulgen-check/hermes/meeting-transcriber/SOUL.md
OK: /tmp/soulgen-check/hermes/todo/SOUL.md
```
