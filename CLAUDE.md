# AI agent entry point (Claude and other tools)

The canonical operating guide for this repository is [AGENTS.md](AGENTS.md). Read it first,
then [HANDOFF.md](HANDOFF.md) for the dated state snapshot and open items.

Hard constraints in brief:

- The Android APK deliverable was removed by user decision; do not reintroduce it. The writing
  PWA (`public/writer/`) remains supported.
- Never commit signing keys, `.env*`, tokens, `node_modules/`, `dist/`, `logs/`, `.tmp/`, or the
  untracked local archive outside the repo.
- Local launcher `/api/*` endpoints are local-only; LAN/static modes intentionally have no APIs.
- Real Ren'Py SDK / Steam / Steamworks behavior is not verified; keep that caveat.

For commands, architecture, invariants, screenshot/path hygiene and the current verification
state, follow [AGENTS.md](AGENTS.md) and [HANDOFF.md](HANDOFF.md) rather than duplicating them.
