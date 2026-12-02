# PIPE-011 (lean): shared Notion updater — Orca preview → Go → publish

Engine: `global/bin/notion-update-page` (one shared engine for Hermes and Orca).
Tests: `global/bin/tests/test-notion-update-page.py` (13 offline tests, all green).

## What changed from the PIPE-011 branch

Removed (unnecessary complexity):
- Ed25519 SSHSIG signing, `~/.publishing/sign-approval.sh`, `orca_allowed_signers`,
  plan expiry, replay protection, `plan_sha256`, exit-5 approval errors.
- Plan artifacts (`--plan-out` / `--plan-file`) and the signed-destination / structural
  re-check machinery.
- Their tests (signing, tampering, expiry, replay, principal mismatch, pairing rules).

Kept (one engine, shared pipeline):
- Draft-branch hash gate, staleness gate, writer op planning, VERBATIM draft text,
  formatting functions, in-place style preservation, table handling.
- CREATE mode (whole draft md → Notion blocks, child PATCHes, read-back, archive on failure).
- Backup → write → read-back verify → auto-rollback; history; baseline refresh; ff push.
- Token-file portability (`NOTION_UPDATE_TOKEN_FILE`, mode 600) and writer key env fallback.

Added:
- One confirmation gate: `--dry-run` prints the preview and writes nothing; a plain run
  prints the preview then asks "Ready to publish? Go?" and exits 3; `--yes` publishes.
  Same for create. No signing, no approval file, no second service, no extra manual steps.

## Verification

```
python3 -c "import pytest,sys; sys.exit(pytest.main(['global/bin/tests/test-notion-update-page.py','-q']))"  # 13 passed
bash global/bin/tests/test-delegate-fallback.sh        # 60 checks passed, 15 cases
python3 global/skills/multi-model-pipeline/test_pipeline_log.py via pytest  # 11 passed
python3 -m py_compile global/bin/notion-update-page    # ok
```

Live test on throwaway page: see `docs/logs/PIPE-011.md`.
