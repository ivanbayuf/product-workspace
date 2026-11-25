import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = "pipeline-log.py"
SCRIPT_SRC = str(Path(__file__).with_name("pipeline-log.py"))


def run_cli(tmp_path, *args, env_over=None):
    env = os.environ.copy()
    env["PIPELINE_DIR"] = str(tmp_path / ".pipeline")
    env["PIPELINE_LOG_STATE"] = str(tmp_path / ".pipeline" / "state.json")
    env["PIPELINE_LOG_RUNS"] = str(tmp_path / ".pipeline" / "runs.jsonl")
    if env_over:
        env.update(env_over)
    return subprocess.run(
        [sys.executable, SCRIPT, *args],
        cwd=str(tmp_path),
        env=env,
        capture_output=True,
        text=True,
    )


def read_state(tmp_path):
    state_path = tmp_path / ".pipeline" / "state.json"
    return json.loads(state_path.read_text())


def read_runs(tmp_path):
    runs_path = tmp_path / ".pipeline" / "runs.jsonl"
    lines = runs_path.read_text().splitlines()
    return [json.loads(line) for line in lines if line.strip()]


@pytest.fixture
def isolated(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("PIPELINE_DIR", str(tmp_path / ".pipeline"))
    monkeypatch.setenv("PIPELINE_LOG_STATE", str(tmp_path / ".pipeline" / "state.json"))
    monkeypatch.setenv("PIPELINE_LOG_RUNS", str(tmp_path / ".pipeline" / "runs.jsonl"))
    shutil.copy(SCRIPT_SRC, tmp_path / SCRIPT)
    return tmp_path


def append_run(tmp_path, run_id, key=None, extra=()):
    args = [
        "append-run",
        "--run-id", run_id,
        "--command", "pytest",
        "--type", "full",
        "--phase", "verify",
        "--step", "unit-tests",
    ]
    if key:
        args += ["--set-state", json.dumps({key: {"status": "done"}})]
    args += list(extra)
    return run_cli(tmp_path, *args)


class TestStateKeyValidation:
    def test_valid_two_part_keys(self, isolated):
        for key in ["ui.6/checkout-screen", "smoke.call/luna-oc"]:
            r = append_run(isolated, f"r-{1000 + abs(hash(key)) % 9000:04d}",
                           key=key)
            assert r.returncode == 0, r.stderr
            assert key in read_state(isolated)

    def test_valid_one_dot_item_key(self, isolated):
        r = append_run(isolated, "r-0007", key="ui.tokens/tokens.json")
        assert r.returncode == 0, r.stderr
        assert "ui.tokens/tokens.json" in read_state(isolated)

    @pytest.mark.parametrize("key", ["ui", "bad key!", "ui.6/", "ui.tokens/a.b.json"])
    def test_invalid_keys_rejected(self, isolated, key):
        r = append_run(isolated, "r-0013", key=key)
        assert r.returncode == 2, f"key {key!r} should be invalid"
        assert not (isolated / ".pipeline" / "state.json").exists()

    def test_set_state_direct_invalid_key(self, isolated):
        r = run_cli(isolated, "set-state", "--key", "ui", "--status", "done")
        assert r.returncode == 2


class TestRunIdOverwrite:
    def test_second_run_overwrites_state_entry(self, isolated):
        r1 = append_run(isolated, "r-0008", key="ui.6/checkout-screen")
        assert r1.returncode == 0, r1.stderr

        r2 = append_run(isolated, "r-0009", key="ui.6/checkout-screen")
        assert r2.returncode == 0, r2.stderr
        runs2 = read_runs(isolated)
        time_b = runs2[-1]["time"]

        entry = read_state(isolated)["ui.6/checkout-screen"]
        assert entry["run_id"] == "r-0009"
        assert entry["time"] == time_b


class TestRunsJsonl:
    def test_one_line_per_run_unique_ids(self, isolated):
        keys = ["ui.6/checkout-screen", "smoke.call/luna-oc"]
        for i, key in enumerate(keys):
            r = append_run(isolated, f"r-{1000 + i:04d}", key=key)
            assert r.returncode == 0, r.stderr
        runs = read_runs(isolated)
        assert len(runs) == 2
        run_ids = [run["run_id"] for run in runs]
        assert run_ids == ["r-1000", "r-1001"]
        assert len(set(run_ids)) == len(run_ids)
        for run in runs:
            assert run["command"] == "pytest"
            assert run["type"] == "full"


class TestNewStateEntryFromAppendRun:
    def test_new_entry_gets_run_id_and_done(self, isolated):
        r = append_run(isolated, "r-0014", key="smoke.call/luna-oc")
        assert r.returncode == 0, r.stderr
        entry = read_state(isolated)["smoke.call/luna-oc"]
        assert entry["run_id"] == "r-0014"
        assert entry["status"] == "done"


class TestSetStateSubcommand:
    def test_set_state_parked(self, isolated):
        r0 = append_run(isolated, "r-0012", key="ui.6/checkout-screen")
        assert r0.returncode == 0, r0.stderr
        r = run_cli(isolated, "set-state", "--key", "ui.6/checkout-screen",
                    "--status", "parked")
        assert r.returncode == 0, r.stderr
        entry = read_state(isolated)["ui.6/checkout-screen"]
        assert entry["status"] == "parked"