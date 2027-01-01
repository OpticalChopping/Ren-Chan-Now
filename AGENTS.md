# AGENTS.md — AI collaborator guide

This file is the canonical operating guide for AI agents working on **Ren'Py StageLab**.
Read this first, then [HANDOFF.md](HANDOFF.md) for the current snapshot and open items.
For product documentation start at [docs/README.md](docs/README.md) and [README.md](README.md).

## Project at a glance

- **What**: a browser-based visual stage editor / director for Ren'Py 8.x visual novels. It
  edits stages, timelines, ADV/NVL dialogue, routes, UI buttons, opening logos, menus, UI sets,
  per-UI-set dialogue / NVL screens and quick buttons, a Steam achievements catalog, and a static
  Ren'Py export. It also ships a small writing PWA
  (`/writer/`) that imports `.stagewriter.json` drafts into StageLab.
- **Repository**: <https://github.com/OpticalChopping/Ren-Chan-Now> (public, branch `main`;
  the local folder is still named `renpy-stagelab`). Git author configured locally:
  `opticalchopping`; never commit credentials/tokens.
- **Naming**: the README title uses the maintainer's branding **`Ren酱Now!!!`** (footer
  `Ren-Chan-Now!`; repository `Ren-Chan-Now`). Code, package name (`renpy-stagelab`), docs and
  historical entries still use **Ren'Py StageLab**. Preserve the README branding edits; do not
  mass-rename code identifiers/package without a request.
- **Version**: `1.0.1` (`package.json`). Do not bump the version unless the maintainer asks.
- **License**: MIT for original code/docs/assets; third-party notices in
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Export/game content remains the user's.
- **Stack**: React 18 + TypeScript + Vite 6 + Zustand + CodeMirror 6 + JSZip; state in IndexedDB
  (`idb-keyval`); local Node launcher (`scripts/serve.mjs`, built-ins only); Playwright E2E;
  Vitest unit tests.
- **Current status**: all local checks pass as of the handoff date:
  `typecheck`, `build`, Vitest **14 files / 119 tests**, E2E **30 steps**, `check:server`,
  `check:renpy`, `docs:check` (**18 Markdown files**). See HANDOFF for the exact verification log.
  Real Ren'Py SDK and real Steam/Steamworks have *not* been verified in this environment.

## User decisions / hard constraints

1. **The Android APK deliverable was removed on purpose.** The user said it was unsatisfactory
   and dropped it. Do **not** reintroduce `android/`, `release/*.apk`, Android build scripts,
   `docs/android-apk-guide.md`, APK screenshots 23/24, or APK download/serve logic unless the
   user explicitly asks. Keep the writing **PWA** (`public/writer/`, `/writer/`, `Writer.bat`).
   `window.StageWriter` native-bridge code remains in `public/writer/app.js` only as unused
   legacy compatibility and must not be advertised.
2. **Never commit secrets.** `.gitignore` excludes `node_modules/`, `dist/`, `.tmp/`, `logs/`,
   `*.tsbuildinfo`, `screenshots/e2e-export.zip`, `*.keystore`, `*.jks`, `*.p12`, `*.pfx`,
   `*.pem`, `*.key`, `.env*` and test reports. A removed-APK archive may exist *outside* the
   repo (typically `../_archive/renpy-stagelab-apk-2026-12-19`); it contains an old signing key
   and must never be added or uploaded. Check `git status --short` before committing.
3. **Do not add a backend/database or network APIs.** All editor data lives in the browser.
   Only the local launcher (`scripts/serve.mjs`) exposes `/api/*`, and only locally with
   `X-StageLab-Token` + same-origin checks. LAN mode disables `/api/*`; static hosting (e.g.
   GitHub Pages) has no terminal / Ren'Py SDK APIs. Do not expose these endpoints without a
   security review.
4. **Do not overclaim validation.** Generated Ren'Py code (including Steam achievements and the
   Steamworks manifest) has only been checked by unit tests, generated-text assertions, fake
   SDK/project checks and browser E2E. No real `renpy.exe`/`renpy.sh`, Lint, Steam client or
   Steamworks backend is available here. Keep the caveats in docs/README accurate.
5. **Keep the project's scale and evidence in sync.** Feature or UI changes usually require:
   unit tests, E2E updates (step count / screenshots), README/docs updates, CHANGELOG entry,
   `docs:check`, and fresh verification. Do not silently drop existing features or docs.

## Repository layout

```text
src/                         React app
  App.tsx, main.tsx          view switching; 9 top-level tabs
  store.ts                   Zustand store, undo/redo, autosave, selection, preview controls
  types.ts                   Project schema (schemaVersion 1), 9-tab AppTab type
  seed.ts                    demo project 《雨停之后》 + blank project
  styles.css / theme-light.css
  components/
    TopBar.tsx               project menu, tabs, lint, Ren'Py link icon, export, theme, help
    StageWorkspace.tsx, StageSidebar.tsx, PreviewStage.tsx, Timeline.tsx, Inspector.tsx
    RouteGraph.tsx, AssetLibrary.tsx, VariableManager.tsx
    UiEditorView.tsx         UI editor (1920x1080 canvas, features/buttons)
    FrontendEditorView.tsx   opening logos, 4 menu screens, UI sets
    DialogueUiView.tsx       dialogue / NVL UI sets: preview, layers, inspector, quick buttons
    AchievementsView.tsx     Steam achievement editor, wall + Steamworks checklist
    ScriptEditorView.tsx, CodeEditor.tsx
    RenpyLinkDialog.tsx, ModalShell.tsx, ModalHost.tsx (help/export/new project/lint/confirm/toast)
    ContextMenu.tsx, contextMenus.tsx, QuickEditDialog.tsx, TypographyModal.tsx (right-click menus, quick edit, typography)
    WriterImportDialog.tsx, LogDock.tsx, TooltipLayer.tsx, common.tsx
  lib/
    compiler.ts              generates 7 .rpy files (script, characters + font styles, variables, transforms,
                             effects, ui [achievements + buttons], frontend)
    validator.ts             project lint issues
    exporter.ts              Ren'Py ZIP + RENPY_EXPORT_README.md + STEAM_ACHIEVEMENTS.json; downloads
    expr.ts                  safe expression subset for conditions
    preview.ts, lanes.ts, factories.ts, describe.ts, ui.ts, frontend.ts
    placement.ts             asset default placement + Ren'Py left/center/right preset helpers
    dialogueUi.ts            say/nvl screen naming, geometry clamps, SVG generation helpers
    assets.ts, storage.ts, logger.ts, terminal.ts
    steamAchievements.ts     API-name rules, readiness, manifest, icon specs
    fonts.ts                 font asset detection, CSS font stacks, browser FontFace preview
    renpyLink.ts             client for local Ren'Py SDK endpoints
    writerImport.ts          .stagewriter.json parser / import plan
public/
  demo/                      generated demo assets + manifest
  writer/                    writing PWA (vanilla JS, local-only data, service worker)
scripts/
  serve.mjs                  local launcher + terminal and Ren'Py SDK APIs + static server
  check-server-api.mjs       API smoke check (needs running preview server)
  check-renpy-link.mjs       isolated API + browser check with fake SDK/project
  export-sample.mjs          regenerates samples/ using running server + Chrome
  check-docs.mjs             relative link / anchor checker
  generate-version-graph.mjs manual SVG version / commit topology generator
  preview-version.mjs        isolated local preview of an old tag / branch (worktree + port)
  gen_*.py                   procedural demo/icon generators
tests/                       Vitest unit tests (14 files, 119 tests) + e2e.mjs + fixtures (incl. OFL Noto subsets)
docs/                        full documentation (16 files; docs/README.md is the index); version-graphs/ = generated SVG topology
samples/                     clean exported Ren'Py ZIP + extracted folder + writer demo JSON
screenshots/                 38 PNG screenshots + small E2E artifacts
.github/workflows/           ci.yml + pages.yml
README.md, CHANGELOG.md, LICENSE, THIRD_PARTY_NOTICES.md, AGENTS.md, HANDOFF.md, CLAUDE.md
```

`src/lib/compiler.ts` is the single source of generated Ren'Py code; `src/lib/exporter.ts`
assembles the ZIP and README; `src/lib/steamAchievements.ts` is shared by UI, compiler,
validator and exporter. Keep that separation when changing features.

## Current invariants / facts

- Top-level tabs: **9** (舞台 / 路线图 / 界面 / 开场菜单 / **对话界面** / **成就** / 素材库 / 变量 / 脚本).
- Generated files: **7 `.rpy`**: `script.rpy`, `stage_characters.rpy`, `stage_variables.rpy`,
  `stage_transforms.rpy`, `stage_effects.rpy`, `stage_ui.rpy`, `stage_frontend.rpy`.
  Hand-written scripts and overrides live in `customFiles` / `scriptOverrides`.
- `Project.schemaVersion` is `1`; old project JSON is normalized by
  `sanitizeImportedProject` in `src/store.ts` (including achievement defaults and `steam.appId`).
- Seed demo: 4 stages, 2 routes, 3 NVL segments, 7 character variants, 6 variables,
  20 assets, 1 achievement feature with 5 achievements (one rare: `ach-remembered-rain`),
  empty Steam App ID, one opening logo, one default UI set (menu buttons 4/8/6/6; dialogue
  window / namebox / NVL window and 6 ADV + 6 NVL quick buttons, custom dialogue UI disabled).
- Timeline UI switching: `UiSwitchEvent { type: 'ui_switch', uiSetId }` is a marker in the
  `ui-switch` lane (9 timeline lanes: dialogue / nvl / visual / ui-switch / effect / bgm / sfx /
  choice / variable). `uiSets[0]` is the new-game default UI; `usesUiSwitchingState(...)` (multiple
  UI sets or any `ui_switch`) emits `default stagelab_active_ui_set = ""` in `stage_ui.rpy` and
  initializes it in `label start` to the first set's slug. Each event compiles to
  `$ stagelab_active_ui_set = "<slug>"` (same-time `ui_switch` events sort before other events).
  Stage-button/menu dispatchers prefer the active UI; the legacy `condition` field is only a
  fallback when the active value is empty (before `label start`). The active value persists across
  stages and in saves/rollback; switching back to the first set requires another `ui_switch` point.
  Preview state uses `activeUiSetId` (`uiSetAtTime`) and `previewUiSetBase` carries the active set
  across branch jumps; `deleteUiSet` retargets `ui_switch` events to the default set. Real Ren'Py
  screen refresh / save behavior is **not verified**; E2E step 26 only checks editor preview /
  Inspector / generated text, not Ren'Py runtime.
- Dialogue / NVL UI sets: `Project.dialogueUi = { enabled: boolean }` (default `false`);
  `UiSetDef.dialogue` holds `window` / `namebox` / `buttons`; `UiSetDef.nvl` holds `window` /
  `buttons` / `lineSpacing`. Panels use normalized center X/Y, a base size in 1920×1080 design
  pixels and a `scale` (ATL `zoom`); quick buttons are placed/sized in design pixels. The top
  `对话界面` page edits this data; opening / menus / UI set names and alternative conditions still
  live in the 开场菜单 page and share `selectedUiSetId`. `sanitizeImportedProject` fills missing
  `dialogueUi` / `dialogue` / `nvl` on old projects; copied UI sets get fresh quick-button ids.
  When enabled, `stage_frontend.rpy` appends per-set `stagelab_say_<slug>` /
  `stagelab_nvl_<slug>` screens, transforms, embedded quick buttons, entry `screen say(who, what)`
  / `screen nvl(dialogue, items=None)` (active-UI dispatch when multiple sets, direct `use` when
  one) and `screen quick_menu(): pass`. Window/text ids (`window`, `what`, `who`, `namebox`),
  `style_prefix "say"` / `"nvl"` and `SideImage()` are preserved. When disabled, generated output
  and generated assets are unchanged. Quick-button actions are Ren'Py actions; `history` /
  `save` / `load` / `preferences` still depend on target-project screens. Real Ren'Py overriding /
  id lookup / style inheritance / load order / 9-slice / `quick_menu` behavior are **not verified**;
  E2E step 27 only checks editor interactions and generated text.
- Visual layers / placement (2027-01-02): the timeline `画面` lane now expands into one row per
  image tag plus a bottom background track, ordered UI-layer → master-layer zorder → stage
  background. Higher zorder / layer is higher on screen; same-zorder ties use most recent
  show/activity. The stage's initial background is a read-only bottom clip (click selects stage
  settings); later `background` events are editable bars until the next switch / stage end on the
  same background track. `SpriteEvent.positionPreset?: 'left'|'center'|'right'|null` compiles to
  `at left/center/right` (native Ren'Py transforms with horizontal alignment + bottom alignment)
  and inherits through the inline ATL block; custom events keep the old x/y path. Asset-level
  `positionPreset` drives new sprite/UI events and stage/background `scene/show ... as stage_bg`;
  `defaultX/defaultY` stores a custom default center. `npm run e2e` step 29 covers layer ordering,
  saving an asset default, and preset insertion; the inspector's "设为该素材默认位置" only changes
  future insertions (existing events keep their own positions). Both fields are optional and
  sanitized on import (`schemaVersion` remains 1). Background custom mode remains full-screen;
  default custom coordinates target sprite/UI overlays. Real Ren'Py visual verification of
  `at left/center/right` is still **not done**.
- `samples/rain-letter-renpy.zip` currently **2,723,268 bytes** (20 assets, 50 generated SVGs,
  includes `STEAM_ACHIEVEMENTS.json`). Its `generatedAt` timestamp can make a fresh export differ
  by a few bytes; if you regenerate it with `npm run sample`, update any byte counts in docs.
- Achievements (`AchievementDef`): `id`, `title`, `description`, `hint`, `condition`, optional
  `steamApiName`, `rare`, `iconAssetId`. `Project.steam?: { appId: string }`.
  Compile emits `define config.steam_appid` when valid, `achievement.register(..., steam=...)`,
  `config.start_interact_callbacks.append(stagelab_achievements_check)`, and
  `achievement.grant` + `achievement.sync` when conditions are met. It does not call Steamworks
  admin APIs. `rare` is a StageLab/manifest flag; Steam rarity is Valve's global-unlock-rate
  behavior. `STEAM_ACHIEVEMENTS.json` is a checklist, not an official import format.
- Ren'Py SDK integration (`scripts/serve.mjs`): local-only authenticated API for config
  (`~/.stagelab/renpy-link.json`; `STAGELAB_CONFIG_DIR` overrides), SDK/project detection,
  directory browser, one-way sync into `game/` with `.stagelab-backup/`, lint (report file in
  config dir + stdout fallback, `STAGELAB_RENPY_LINT_TIMEOUT_MS`), detached run, open-folder.
  Protected target files: `game/screens.rpy`, `options.rpy`, `gui.rpy` are never overwritten.
  Sync never deletes target files and does not copy README / Steam manifest.
  `STAGELAB_DISABLE_RENPY=1` or `STAGELAB_DISABLE_TERMINAL=1` disables it.
- Static GitHub Pages build: Vite uses `base: './'`; static deployment works under a repo
  subpath, but `/api/session` returns 404 (expected) and terminal/Ren'Py SDK/LAN features are
  unavailable. The writer PWA is served at `/writer/`.
- Right-click quick actions: stage menu (properties / typography / character fonts / duplicate / set start /
  delete), event menu (properties / seek / duplicate / delete; dialogue & NVL also quick edit + preset
  effects / SFX at the clip start), and preview element / dialogue / NVL menus. `QUICK_EFFECT_PRESETS`
  and `insertPresetEffect` / `insertPresetSfx` are authoritative; `data-action` attributes are E2E hooks.
- Typography: `AssetKind` includes `'font'` (`.ttf` / `.otf`, ≤ 20MB, exported to `fonts/`);
  `Project.typography = { advFontId, nvlFontId }`; `CharacterDef.textColor` / `fontId`. Browser preview
  uses FontFace; `stage_characters.rpy` emits `style say_dialogue / say_label` (ADV),
  `style nvl_dialogue / nvl_label / nvl_thought` (NVL) and `Character(..., who_font / what_font / what_color)`
  (custom narrator font/text color uses `Character(None, …)`). Real Ren'Py font rendering / style init
  precedence is **not verified**; keep that caveat.
- Help modal now has **14 quickstart steps** (step 2 mentions the 9 timeline lanes and UI 切换;
  step 9 explains default UI + timeline switching; step 13 typography / right-click; step 14 adds
  the dialogue / NVL UI sets page; steps 10–11 unchanged).
- Git versioning (user decision, 2026-12-28): keep **manual tags only** — do **not** add an automatic
  release/version-bump script or auto-tag workflow. Current local baseline tag `v1.0.1` points at
  `ea81006`; main is the stable line. Long-lived special scenarios use in-repo branches
  `fork/<scenario>` with fork tags `fork/<scenario>/vX.Y.Z`; ordinary changes use `feature/*`.
  `docs/git-versioning-guide.md` is the authoritative guide. Generated SVG topology:
  `npm run graph:versions` → `docs/version-graphs/version-topology.svg` (tags/branch tips, nearest
  landmark ancestors) and `commit-topology.svg` (all local-reachable commits); run manually after
  tagging / branch changes. `npm run preview:version -- <ref> --port 4174` creates a detached Git
  worktree under ignored `.versions/<ref>`, installs deps/builds if needed and serves an old version
  on another port. Different ports = different browser origins = isolated IndexedDB/localStorage;
  `.versions/` and `backups/` are ignored. Browser project data is backed up/restored manually via
  the in-app 工程 JSON export/import (documented in the guide), never by Git. Only local development
  exists today; GitHub Pages / production multi-version deployment is not configured.
- No Android/APK: no `android/`, `release/`, APK scripts/XML/screenshots, APK docs or APK
  downloads. `Writer.bat` is LAN PWA only.

## Commands (run from repository root)

Node.js 20+ (Node 24 used here); npm; Chrome/Chromium for E2E and `check:renpy`.

```bash
npm ci                 # or npm install
npm run typecheck
npm test               # Vitest: 14 files / 119 tests currently
npm run build          # tsc -b && vite build; dist/ is ignored
npm run docs:check     # currently 18 Markdown files, 0 problems
npm run graph:versions # manual version / commit topology SVG generation
```

On Windows in constrained environments (Node/esbuild/Playwright may fail on system TEMP):

```powershell
$env:TEMP = Join-Path (Get-Location) '.tmp'
$env:TMP = $env:TEMP
New-Item -ItemType Directory -Force -Path $env:TEMP | Out-Null
```

**E2E** (30 steps; requires the built app + local launcher + Chrome; not in CI):

```bash
npm run build
npm run preview        # terminal A: http://127.0.0.1:4173/ (local launcher APIs)
npm run e2e            # terminal B
```

`check:server` needs a running preview server. `check:renpy` needs `npm run build` + Chrome;
it starts its own isolated launcher/random port/temp config dir and uses a fake SDK/project.
`npm run sample` needs a running launcher at 4173 + Chrome and overwrites `samples/`.
`npm run preview:version -- <tag|branch> --port 4174` previews an old version from a detached
worktree in `.versions/`; it is a local preview helper, not a release script.

### Screenshots / regenerated artifacts

- Screenshot numbers: `01`–`22`, `25`–`38` (38 PNGs). **23/24 intentionally removed** with the
  APK. `29`–`31` come from `npm run check:renpy`; `32`–`38` from E2E (`34` context menu, `35`
  typography, `36` UI switch, `37` dialogue UI, `38` layered visual tracks / default placement);
  `01`–`22` and `25`–`28` are E2E screenshots. `screenshots/e2e-export.zip` is a temporary E2E download (ignored);
  other `e2e-*.json/txt` artifacts are tracked.
- `npm run e2e` overwrites `01`–`22`, `25`–`28`, `32`–`38`. `npm run check:renpy` overwrites
  `29`–`31`.
- **Path hygiene**: running `check:renpy` normally makes the fake SDK/config paths use the OS
  temp directory, which can expose a local Windows username in screenshots 29–31. The committed
  versions were regenerated under a temporary mapped drive `V:`. To reproduce on Windows:
  map a drive to a workspace folder, set `TEMP`/`TMP` to `V:\t`, run `npm run check:renpy`, then
  unmap and delete the temp folder (this needs permission to run `subst`). Check the images
  after regenerating; never publish a path containing a username. Do not renumber screenshots.
- `docs:check` forbids Markdown lines starting with `+` (diff-style) and validates relative
  links/anchors; keep image/doc paths relative and update counts in README/docs/tests when
  they change.

## Workflow for the next AI

1. Read `AGENTS.md`, `HANDOFF.md`, `README.md` and `docs/README.md`.
2. Check `git status -sb`, `git log --oneline -5`, `git remote -v`. The remote is
   `https://github.com/OpticalChopping/Ren-Chan-Now.git`; branch `main`. Local Git credentials
   belong to the maintainer; do not extract or ask the user to paste tokens. If push fails with
   `Repository not found`, check repo existence/name or authentication with the user.
3. For any feature change: locate the authoritative module (`compiler.ts`, `exporter.ts`,
   `steamAchievements.ts`, etc.), add/adjust tests, run the relevant checks, then update docs
   and CHANGELOG. `docs/data-and-script-reference.md`, `architecture.md`, `api-reference.md`,
   `testing-and-acceptance.md` and the feature guides are kept in sync with implementation.
4. User-facing Chinese copy is the default (UI and docs); code identifiers are English.
5. Before finishing: `npm run docs:check`, `npm run typecheck`, `npm test`, and any affected
   build/E2E/check scripts. If you changed screenshots or sample counts, update all references.
6. Commit with a clear message (existing style: `chore: ...`, `feat: ...`) and push only if
   credentials are available. Never force-push or rewrite shared `main` without permission.

## Verification status & open items

See [HANDOFF.md](HANDOFF.md) for the dated snapshot. Summary:

- Verified locally: typecheck, build, 119 unit tests, 30-step E2E, `check:server`, `check:renpy`
  (fake SDK), `docs:check`, sample 2,723,268 bytes, GitHub Pages-style static subpath load
  (editor + writer; expected `/api/session` 404).
- **Not verified**: real Ren'Py SDK Lint/launch/Steam sync, real Ren'Py font loading / CJK glyph coverage / style precedence, real Steam client/Steamworks backend,
  real Android hardware (APK is removed), GitHub Actions/Pages live deployment from this
  environment (workflow files exist; enable Pages → Source: GitHub Actions in repo settings).
- The removed APK source/artifacts are not in the repository. Do not restore them without a
  new explicit user request; a local archive outside the repo is not part of the deliverable.

## Do not do

- Do not re-add Android APK build artifacts, signing keys, or APK docs/screenshots.
- Do not commit `node_modules/`, `dist/`, `logs/`, `.tmp/`, `*.tsbuildinfo`, `screenshots/e2e-export.zip`,
  local archive files, keys, tokens or `.env*`.
- Do not claim real Ren'Py/Steam validation or a live GitHub Pages deployment without checking.
- Do not add a runtime backend, upload project data, or expose `/api/*` over LAN.
- Do not break the 7 generated `.rpy` contract, `schemaVersion: 1`, or existing sample/screenshot
  references without updating docs and tests.
- Do not hand-edit `docs/version-graphs/*.svg`; rerun `npm run graph:versions`. Do not commit
  `.versions/`, `backups/`, or create automatic release/tag scripts against the user's manual-tag decision.
- Do not edit `.git/` internals or generated `dist/` by hand.
