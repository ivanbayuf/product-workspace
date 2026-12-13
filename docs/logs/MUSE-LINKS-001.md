# Task log: MUSE-LINKS-001

## 2026-12-13 18:44 · dev · claude-code (opus 5.5) · Muse web links reach the output; Muse may search in War Room
- Read: vendor/muse-client/dist/index.mjs (MuseTurn.message), src/muse-adapter.mjs, one raw Muse delta.message_done payload captured on the VPS (throwaway /tmp script, removed)
- Did: client passes payload.resources (http/https uri + label) through as reply.sources (patches/muse-client-reply-sources.patch, VENDOR_MANIFEST hashes updated, verify ok); adapter appendMuseSources() lists them under "Sources:" above a trailing ===END===/===FAILED===; delegate allows muse-app --web on plain read steps with a web-search header; war-room-round passes --web to Muse too; war-room.md updated. Tests: muse 26/26, stage2 193/193, war-room 32/32. Real VPS call (patched copy in /tmp, removed): 5 source URLs listed, --pipeline-output marker check passed → branch fix/muse-links
- Found: Muse searches the web itself and sends links only in payload.resources; display_text has none, so the client dropped them
- Decided: links appended by our adapter (not the vendored client) so the finish marker stays last
- Next: Ivan approves merge; Hermes picks up via hermes-refresh.sh (Muse runs on the VPS)
- Status: review
