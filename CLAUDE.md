# Sam's Dashboard

## Response & Search Rules

STRICT — these override all defaults:
- **Efficiency**: minimize tool calls. Chain bash commands with `&&`. Read/write multiple files in parallel. Never make the user approve 7 separate operations when 2 would do.
- Responses: short numbered list of changes only. No explanations unless asked.
- ALWAYS use the Grep tool (never `grep`/`rg`/`find` via Bash). Use `-C 1` or no context. Expand only if first result is insufficient.
- ALWAYS use the Read tool (never `cat`/`head`/`tail` via Bash). Grep for exact function/line first, then read only that range.
- NEVER read a full large file in one pass: overview.js, features.js, core.js. Always grep the section keyword first.
- Token budget: form a hypothesis after ≤5 searches. Make the fix. Do not keep searching to confirm — trust the fix.
- **"update rules"**: update only affected rules files AND update the Style Guide page (`renderGuidePage()` in features.js) if the change affects colors, task types, keyboard shortcuts, or multi-select behavior. Terse reusable patterns only. Merge into existing entries where possible. Skip if nothing changed.
- **Cleanup**: always delete temporary/mockup files (e.g. `*-mockup.html`) when done with them. Never leave test artifacts in the repo.
- **Mockups**: when creating mockup HTML files, always auto-open in browser via `open <file>`. Never make the user navigate to the file manually.

---

## Git Workflow

Auto-commit after every turn via Stop hook (pushes to `main` = PRODUCTION, `sams-dashboard.pages.dev`, since 2026-10-21). No manual action needed. Dev is no longer used; never use or mention it.

**"push" / "push to production" / "push to prd"** → ALL mean production (since 2026-10-21). Every turn already auto-pushes to prd; "push" = confirm it's live (`git fetch origin main && git log origin/main..HEAD` empty, curl `sams-dashboard.pages.dev/version.json`). Manual steps in `rules/deploy.md`.

**Why prd is the daily-use site (2026-10-21):** Gmail flights OAuth redirect (`https://sams-dashboard.pages.dev/api/flights?mode=auth-callback`) and YouTube OAuth only work on prd. Homescreen PWA must use the prd link `https://sams-dashboard.pages.dev`.

---

## Rules Reference

Grep the relevant file only — do not read files not needed for the task:
- `rules/core.md` — architecture, auth, data/persistence, undo/redo
- `rules/tasks-ui.md` — overdue logic, task modals, interaction patterns, UI notes
- `rules/wr-system.md` — WR rules, non-WR recurring, X menus, skip behavior, WR-specific drag/drop
- `rules/pages.md` — per-page rules (overview, shopping, travel, pup skills, birthdays, recipes, HEB/grocery, etc.)
- `rules/videos.md` — videos page (data model, views, stages, inline editing, grouping, keyboard shortcuts)
- `rules/cinema.md` — cinema page (data model, layout, drag/drop + selection gotchas, modal tab/Enter flow, keyboard shortcuts)
- `rules/ui-best-practices.md` — **read before building/restyling any UI**: modals, cards/lists, drag-sort, toggles vs flags, persistence, dark mode, color. "update ui rules" amends it.
- `rules/deploy.md` — push to production steps
- `rules/dark-mode.md` — dark mode design system, CSS/JS patterns, per-page checklist, completed/remaining pages
- `rules/themes.md` — color-theme swatch system (`THEMES`, `applyTheme()`), the Modern (Apple-style) opt-in theme, and hard-won cross-engine/WebKit gotchas
- `rules/mobile.md` — **mobile PWA only** (mobile.html/css/mobile-overview.js). Architecture, tab system, all interaction patterns, iOS rules, init flow. Read this before any mobile work. Do NOT read for desktop tasks.
- `rules/alexa.md` — Alexa voice integration (intents, env vars, Alexa Developer Console setup, testing)
