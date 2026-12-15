---
name: graphify-use
description: Use the repo's Graphify knowledge graph before broad file scans.
---
# Graphify Navigation

- When `graphify-out/GRAPH_REPORT.md` exists, read it first to see the repo's key modules, entry points, and god nodes before scanning directories.
- When `graphify-out/graph.json` exists, run `graphify query "<question>"` to trace callers, importers, and related symbols instead of grepping blindly.
- Always verify claims against the actual source files you open; use Graphify to find the right files in fewer turns.
