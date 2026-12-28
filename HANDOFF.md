# HANDOFF.md — project handoff snapshot

> Updated: 2026-12-28. This is the dated state snapshot for the next AI/maintainer.
> Read [AGENTS.md](AGENTS.md) for the operating guide, constraints and commands.
> Product docs: [README.md](README.md) and [docs/README.md](docs/README.md).

## Snapshot

| Item | Value |
|---|---|
| Project | Ren'Py StageLab (README branding: **`Ren酱Now!!!`**) — browser visual stage editor/director for Ren'Py 8.x |
| Repository | <https://github.com/OpticalChopping/Ren-Chan-Now> (public) |
| Local folder | `renpy-stagelab/` (remote repo name is `Ren-Chan-Now`) |
| Branch / remote | `main` → `origin/main` |
| Version tag | `v1.0.1` (annotated, baseline `ea81006`; pushed; manual tag policy) |
| Version | `1.0.1` (`package.json`) |
| License | MIT ([LICENSE](LICENSE)); third-party notices in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) |
| Base commit | `20dea51` — `chore: initial commit (Ren'Py StageLab 1.0.1)` |
| Handoff commit | `b148574` — `docs: add AI handoff guide and repository publishing info`; followed by `74eb425` (docs handoff record) |
| Latest feature commit | `a130e11` — `chore: add Git versioning workflow and topology tools` (2026-12-28), pushed to `origin/main` with its docs follow-up and annotated tag `v1.0.1`; the push reported the repository moved to `Ren-Chan-Now.git`. Previous pushed feature commit: `0715bdc`. |
| Tech stack | React 18, TypeScript 5.9, Vite 6, Zustand, CodeMirror 6, JSZip, IndexedDB; Node local launcher; Vitest + Playwright |
| Node / Chrome used | Node 24.20 (Node 20+ supported); Chrome at `C:/Program Files/Google/Chrome/Application/chrome.exe` (auto-detected by tests) |

## What is complete

- **9 top-level tabs**: 舞台 / 路线图 / 界面 / 开场菜单 / 对话界面 / 成就 / 素材库 / 变量 / 脚本.
- **Git version management (2026-12-28, local-development setup)**: local `main` is the stable line,
  baseline annotated tag `v1.0.1` points at `ea81006`; tags stay manual (no automatic release script
  by user choice). Short-lived work uses `feature/<topic>`, long-lived scenario forks use in-repo
  branches `fork/<scenario>` with independent tags `fork/<scenario>/vX.Y.Z`. `npm run graph:versions`
  writes `docs/version-graphs/version-topology.svg` (branch tips / tags to nearest landmark
  ancestors) and `commit-topology.svg` (all locally reachable commits); `npm run preview:version --
  <ref> --port 4174` creates a detached worktree under ignored `.versions/<ref>`, installs/builds
  if needed and serves the old version on a second port. Different ports = different browser
  origins, so IndexedDB / localStorage are isolated; `.versions/` and `backups/` are ignored.
  Browser project data stays manual via 工程 JSON export/import (documented in
  `docs/git-versioning-guide.md`). Only local development exists; no production / GitHub Pages
  multi-version deployment is configured, and GitHub-side fork / branch protection settings are
  web-only.
- **Dialogue / NVL UI sets (2026-12-28)**: `Project.dialogueUi.enabled` (default `false`);
  each `UiSetDef` now carries `dialogue` (window / namebox / quick buttons) and `nvl` (window /
  quick buttons / line spacing). The top `对话界面` page edits default center X/Y, base size,
  whole-panel scale, background image or generated 9-slice color SVG, border / radius / padding /
  opacity, NVL line spacing and quick-button label / action / position / size / colors. It shares
  `selectedUiSetId` with the 界面 and 开场菜单 pages. Sanitization fills old projects; copied sets
  re-id quick buttons. Enabling it appends per-set `stagelab_say_<slug>` / `stagelab_nvl_<slug>`
  screens, transforms, embedded buttons, entry `screen say` / `screen nvl` (active-UI dispatch
  when multiple sets) and empty `screen quick_menu(): pass` to `stage_frontend.rpy`; disabled
  output / assets are unchanged. Tests cover generated text and old-project defaults; real
  Ren'Py screen override / id lookup / 9-slice / style inheritance / `quick_menu` behavior is
  **not verified** (E2E step 27 only checks editor + generated text).
- **Timeline UI switching (2026-12-27)**: new `UiSwitchEvent { type: 'ui_switch', uiSetId }` in a
  dedicated 9th lane (`ui-switch`, after 画面), inserted from the timeline toolbar; the Inspector
  lets the user choose the target set (and the context menu lists targets). New games start on the
  first UI set and keep it until a switch point; each point changes `stagelab_active_ui_set` and
  the new set persists across later stages / events until the next point. Active state lives in
  `default stagelab_active_ui_set = ""` (`stage_ui.rpy`) initialized in `label start`; stage-button
  and menu dispatchers prefer the active set and fall back to the legacy optional `condition` /
  default set only when it is empty. Deleting a set retargets its `ui_switch` events to the default
  set. Preview shows an active-UI badge, filters stage buttons to the active set, carries the set
  across branch jumps (`previewUiSetBase`), and Debug HUD shows `UI：套件名`. Generated code and
  preview are tested; real Ren'Py screen refresh / save behavior is **not verified**.
- **Right-click quick editing (2026-12-20)**: right-click stage canvas → stage properties / font & typography / character fonts & colors / duplicate / set start / delete (confirm); right-click timeline clips → quick edit dialogue / NVL, open properties, seek, duplicate, delete; right-click any dialogue or NVL clip (or the ADV box / NVL page in preview) → one-click preset effects (flash / shake / zoom / blur / letterbox) and SFX assets at the clip start; right-click preview sprites / UI overlays → their event menu. Generic `ContextMenu` portal with viewport clamping, keyboard navigation and `data-action` hooks; `QuickEditDialog` for dialogue and NVL pages.
- **Typography (2026-12-20)**: TTF / OTF font assets in `fonts/` (≤ 20MB, uploaded in 字体与排版 or the asset library); `Project.typography.advFontId / nvlFontId`; per-character `fontId` / `textColor` alongside the existing name/theme `color`. Browser preview uses FontFace; `stage_characters.rpy` emits `style say_dialogue / say_label` and `style nvl_dialogue / nvl_label / nvl_thought` plus `Character(who_font / what_font / what_color)` (narrators with custom font/text color become `Character(None, …)`). Font files export to `game/fonts/`; E2E fixtures are Noto Sans / Serif SC subsets (OFL).
- Stage editor: multi-track timeline (dialogue, NVL, sprites, UI, UI-set switching, BGM, SFX,
  effects, choices, variables), live preview, debug HUD, undo/redo, IndexedDB autosave,
  import/export project JSON.
- Route graph, variable manager, asset library, script editor (generated files + manual
  override/hand-written files), six-language-style Chinese inline comments option.
- UI editor: 1920×1080 canvas, button placement/size, feature library (achievements, save/load/
  preferences, custom targets, menus), UI sets, 9-slice SVG backgrounds.
- Opening logos, four menu screens (main/settings/ingame/pause), UI sets switched by timeline
  points (with legacy conditions as fallback before gameplay).
- Steam achievement editor: Steam App ID, API names, name, description, rare flag, icon upload/
  selection, condition, wall preview, Steamworks checklist, JSON manifest download/copy.
  Generates `define config.steam_appid`, `achievement.register(..., steam=...)`, interaction
  callback checks, `achievement.grant` + `achievement.sync`; local persistent + optional Steam sync.
- Ren'Py SDK link dialog: configure SDK + target project, directory browser, one-way sync into
  `game/` with backups, protected core files, lint, launch, open-folder, debug log; local-only
  authenticated API. Fake-SDK verification only (real SDK untested).
- 7 generated `.rpy` files (+ custom/overridden scripts), ZIP export with README and
  `STEAM_ACHIEVEMENTS.json`, sample ZIP + extracted demo in `samples/`.
- Writing PWA 「墨稿」 (`/writer/`, `Writer.bat` LAN mode, `.stagewriter.json` import/export,
  local data, service worker); APK support **removed** (see below).
- GitHub housekeeping: `.gitignore`, `.gitattributes`, `.editorconfig`, `.github/workflows/ci.yml`
  (typecheck/tests/docs/build), `.github/workflows/pages.yml` (build + deploy `dist/` to Pages).
- Documentation set: 18 Markdown files (README, CHANGELOG, 16 under `docs/`), 37 screenshots
  (01–22, 25–37; 34 = context menu, 35 = typography, 36 = UI switch, 37 = dialogue UI). Screenshots 29–31 regenerated with a temporary `V:` drive so no local username
  path appears. Old APK screenshots 23/24 removed.
- License: MIT for original code/docs/demo assets (`LICENSE`), `"license": "MIT"` in `package.json`,
  README 许可证 section, third-party notices with full MIT/ISC/Apache-2.0 texts.

## Recent removals / decisions

- **Android APK removed entirely** (user request, 2026-12-19). Deleted from project worktree:
  `android/`, `release/`, `docs/android-apk-guide.md`, `scripts/gen_android_icons.py`,
  `screenshots/23-apk-embedded-home.png`, `screenshots/24-apk-embedded-export.png`, APK scripts in
  `package.json`, APK download logic/prints in `scripts/serve.mjs`, APK help text in `ModalHost`.
  An untracked local archive may exist at `../_archive/renpy-stagelab-apk-2026-12-19` (contains the
  old APK and a signing key). It is **not part of the repository** and must never be committed.
- **License added**: MIT (Copyright 2026 Ren'Py StageLab contributors). If the maintainer wants a
  different license or legal name, update `LICENSE`, `package.json`, README and CHANGELOG.
- **Screenshots sanitized**: 29–31 show `V:\t\stagelab-renpy-link-…` fake paths (no home directory).
  Regenerating via `npm run check:renpy` without the temporary-drive trick will reintroduce the
  local temp path; see AGENTS.md `Screenshots / regenerated artifacts`.
- **Repository renamed on GitHub**: local remote is
  `https://github.com/OpticalChopping/Ren-Chan-Now.git`. Older instructions/messages may mention
  `opticalchopping/renpy-stagelab`; the public repo name is `Ren-Chan-Now`.

## Verification record (2026-12-28, local Windows + Chrome)

| Check | Result / notes |
|---|---|
| `npm run typecheck` | pass |
| `npm run build` | pass (Vite; `dist/` ignored; no APK copy anymore) |
| `npm test` | **14 files / 111 tests pass** (dialogue / NVL UI adds 3 tests across compiler / frontend / validator) |
| `npm run e2e` | **29 steps pass** (Chrome headless, 1600×1000; writer step 430×900). Step 25 right-click context menu, step 26 timeline UI switching, step 27 dialogue UI, step 28 typography, step 29 writer PWA. Requires built `dist/` + local launcher at 4173 (with permission to spawn terminal child processes). E2E overwrites screenshots 01–22, 25–28, 32–37 and downloads `screenshots/e2e-*` artifacts. |
| `npm run check:server` | pass (needs preview server; terminal API, auth, 409, stop/logs) |
| `npm run check:renpy` | pass — isolated launcher random port, isolated temp config dir, fake SDK/fake project; API + UI; writes screenshots 29–31. This run's regenerated 29–31 contained local temp paths, so they were restored to the committed path-sanitized `V:` versions; future regeneration should use a temporary mapped drive `V:`. |
| `npm run graph:versions` | pass — generated the two topology SVGs for this repo and for a temporary fixture with `fork/*`, `feature/*`, merges and slashes in tags; rendered in Chrome |
| `npm run preview:version -- v1.0.1 --port 4174` | pass — detached worktree `.versions/v1.0.1`, `npm ci` + build (~1 minute first run), served concurrently with 4173; localStorage isolated across the two origins; stopped and removed the test worktree |
| `npm run docs:check` | **18 Markdown files, 0 problems** (after 2026-12-28 versioning docs sync) |
| `npm run sample` | not rerun after last source changes; existing sample is 2,723,268 bytes, includes `STEAM_ACHIEVEMENTS.json`, 20 assets, 50 SVGs; its embedded README predates the optional dialogue / NVL UI row (seed has `dialogueUi.enabled = false`, so generated scripts / SVG counts are unchanged) |
| Static GitHub Pages-style subpath | tested earlier with a local server at `/renpy-stagelab/`: editor + `/writer/` loaded, images loaded; only expected `/api/session` 404; **live GitHub Pages not verified** |
| Git push | Success: `git push origin main` sent `a130e11` and `6bccc1c`, and `git push origin v1.0.1` created the baseline tag on the remote; the remote reported the repository moved to `https://github.com/OpticalChopping/Ren-Chan-Now.git`. The final handoff docs follow-up is pushed too. Never paste tokens into the repo. |

## Known limitations / open items

1. **Real Ren'Py SDK not installed/verified**: `achievement.*`, `config.steam_appid`,
   `config.start_interact_callbacks`, `run`/Lint/--error-code/output handling, icons and the
   generated screens were only checked via unit tests, generated text, fake SDK/project and E2E.
   The 2026-12-20 typography feature is in the same position: `stage_characters.rpy` emits
   `style say_dialogue / say_label` (ADV), `style nvl_dialogue / nvl_label / nvl_thought` (NVL) and
   `Character(who_font / what_font / what_color)` (narrator custom styling uses `Character(None, …)`),
   while browser preview uses FontFace. Real Ren'Py font loading, CJK glyph coverage, NVL window
   screen fonts and init-order precedence against a target project's own `style` overrides are
   **not verified**; check them in a real project (Lint + run).
   The 2026-12-27 timeline UI switching feature is also only tested via generated text,
   unit tests and browser preview: `default stagelab_active_ui_set`, `label start` initialization,
   `$` assignments on `ui_switch`, active-UI screen branches, cross-stage persistence, save /
   rollback and `main_menu` behavior still need real Ren'Py Lint / runtime acceptance.
   The 2026-12-28 dialogue / NVL UI feature is also only checked via generated text, unit tests
   and browser preview: per-set `screen say` / `screen nvl` overrides, `use` + displayable id
   lookup (`window` / `what` / `who` / `namebox`), transform / `zoom` behavior, target-project
   `style_prefix` / `gui.rpy` load order, 9-slice backgrounds, empty `quick_menu` override and
   NVL `items` still need real Ren'Py Lint / runtime acceptance.
   Real acceptance checklists: `docs/renpy-sdk-integration-guide.md` §6,
   `docs/steam-achievements-guide.md` §10, `docs/menus-and-splash-guide.md`.
2. **Real Steam/Steamworks not verified**: no Steam client/backend. StageLab does not call
   Steamworks admin APIs, does not upload achievements/icons, and cannot force Steam's "rare"
   display (Valve computes it from global unlock rates). `STEAM_ACHIEVEMENTS.json` is a checklist,
   not an official Steamworks import format.
3. **GitHub Pages / CI**: workflow files exist and are pushed; whether Pages is enabled and what
   the first Actions runs reported has **not** been verified from this environment. To publish:
   repo Settings → Pages → Source **GitHub Actions**; expected URL
   `https://opticalchopping.github.io/Ren-Chan-Now/` (unverified). CI does not run E2E or
   `check:renpy` (needs Chrome + launcher); run locally as above.
4. **APK removed** — do not restore; writing PWA is the only mobile deliverable. `window.StageWriter`
   native bridge remains unused legacy code in `public/writer/app.js`.
5. **Git state**: feature commit `a130e11` (2026-12-28), its topology refresh and handoff docs
   follow-ups are on `origin/main`; annotated baseline tag `v1.0.1` (at `ea81006`) is on the remote;
   the remote reported the repository moved to
   `https://github.com/OpticalChopping/Ren-Chan-Now.git`. Earlier attempts in this environment
   had failed with `schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS`, so keep
   using the maintainer's credential manager when pushing. No Git identity/token should be changed
   or exposed by an AI. The GitHub remote reports its canonical URL as
   `https://github.com/OpticalChopping/Ren-Chan-Now.git` (lowercase URL still works).
6. **Environment-specific pitfalls**:
   - On Windows, `npm run build` / Playwright may fail on esbuild temp cleanup unless
     `TEMP`/`TMP` point into the workspace (`.tmp`); use the PowerShell setup in AGENTS.md.
   - `npm run build` deletes `dist/`; it is not committed. GitHub Pages rebuilds it in CI.
   - `npm run sample` overwrites `samples/rain-letter-renpy.zip` and its extracted directory and
     needs a running server at 4173 + Chrome. ZIP byte sizes can vary slightly with the manifest
     timestamp; update docs counts if regenerated.
   - `npm run e2e` and `npm run check:renpy` overwrite screenshots; don't publish screenshots with
     local usernames. E2E artifacts `screenshots/e2e-export.zip` are intentionally ignored;
     `e2e-steam-achievements.json`, `e2e-log-export.txt`, `e2e-writer-draft.stagewriter.json` are
     tracked small artifacts.
    - `.tmp/`, `logs/`, `node_modules/`, `dist/`, `*.tsbuildinfo` are ignored; never commit them.
    - 2026-12-20: `npm run e2e` now has 27 steps and writes screenshots 34–35; step 26 uploads
      `tests/fixtures/e2e-adv-sans.otf` / `e2e-nvl-serif.otf` (Noto CJK subsets under SIL OFL,
      license in `tests/fixtures/OFL-NotoCJK.txt`) and asserts FontFace loading and generated
      `stage_characters.rpy`. The fixture fonts are tiny subsets for tests, not product fonts.
    - 2026-12-27: `npm run e2e` now has 28 steps and writes `36-ui-switch.png`; step 26 inserts two
      timeline UI switch points and verifies the preview badge / stage-button filtering plus
      generated text in `stage_ui.rpy`, `stage_frontend.rpy`, and `script.rpy`; step 27 is
      typography and step 28 is the writer import. `requirements` for UI switching: the E2E
      step uses clipboard permissions to read complete script files.
    - 2026-12-28: `npm run e2e` now has 29 steps and writes `37-dialogue-ui.png`; step 27 edits the
      dialogue / NVL UI sets page and checks generated `screen say` / `screen nvl` text, while
      typography and writer import moved to steps 28 / 29. The `nav()` helper matches tab labels
      by prefix because `对话界面` now contains `界面`; if adding more tabs, keep using that helper.
    - 2026-12-28 (Git versioning): manual tags only (no release / version-bump script). Run
      `npm run graph:versions` after tag / branch changes and commit `docs/version-graphs/`;
      `npm run preview:version -- <ref> --port 4174` creates ignored `.versions/<ref>` worktrees,
      runs `npm ci` + build on first use and serves an old version; clean up with
      `git worktree remove --force .versions/<ref>`. `.versions/` and `backups/` are gitignored;
      project data backups are manual JSON exports/imports. Current baseline tag is `v1.0.1` at
      `ea81006`.
7. **License**: `Copyright (c) 2026 Ren'Py StageLab contributors` is generic; maintainer may
   replace with their legal name. Demo assets are original/procedurally generated; no third-party
   images/music. Dependencies are documented in `THIRD_PARTY_NOTICES.md`; update it if adding
   runtime dependencies.
8. **Product-level known boundaries** (details in README「已知边界与后续方向」):
   not a Ren'Py runtime; preview is its own implementation; no reverse import of arbitrary
   `.rpy`; single-entrance animations; camera effects conflict; dialogue / NVL box, namebox and
   quick-button customization now exists, but not full GUI customization (save / load /
   preferences screens still come from the target project);
   manual cross-stage jumps only; project size limited by browser/IndexedDB; LAN/static mode
   lacks terminal and SDK APIs.

## Suggested next steps (priority)

1. Verify `git status -sb`; push the handoff commit if ahead (using maintainer credentials).
2. Check GitHub Actions and enable/verify Pages (Settings → Pages → Source GitHub Actions);
   confirm the static site loads editor + `/writer/` and that `/api/session` absence is expected.
3. If a real Ren'Py 8.x SDK is available, run the real-SDK acceptance checklist; if Steam is
   available, follow `docs/steam-achievements-guide.md` §10. Record results and update the
   "未验证" statements honestly.
4. Optional: add a maintainer-selected license holder; consider CI coverage for E2E/check:renpy
   (needs Chrome and a launcher); consider screenshot path sanitization automation.
5. Continue from the user's next feature request; preserve the APK removal, local-only security
   model and documentation/test counts.

## First 5 minutes for a successor

```powershell
cd renpy-stagelab
git status -sb; git log --oneline -5; git remote -v
npm run docs:check
npm test
npm run typecheck
# full E2E: npm run build; npm run preview (other terminal); npm run e2e
```

Read (in order): `AGENTS.md` → `HANDOFF.md` → `README.md` → `docs/README.md` →
`docs/architecture.md` → the guide for the area you will change. For code changes start in
`src/lib/compiler.ts` / `exporter.ts` / `steamAchievements.ts` / `src/store.ts`, then update tests
and `CHANGELOG.md` + relevant docs. Do not touch `.git/` internals, generated `dist/`, or the
untracked `_archive` outside the repo.
