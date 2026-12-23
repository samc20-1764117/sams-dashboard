# UI Best Practices (living doc)

Distilled from the pages/modals built so far + Sam's feedback. Follow for any new UI; say "update ui rules" to amend. Terse, reusable patterns only.

## Principles (what Sam likes)
- **Sleek, calm, low-noise.** Few controls visible; details on hover/tooltip/expand (salary chart → inflation tooltip; cards show subtitle only, list shows everything).
- **Direct manipulation over dialogs.** Select text → click color; drag to reorder; inline edit. No hint text explaining shortcuts ("select words first / ⌘E" was removed).
- **Real controls for real states.** Binary setting = real switch (`.sal-sw`, role=switch). A *flag/mark* (important, focus) = star pill, NOT a toggle. Mutually exclusive views = segmented pill (`.pr-seg`).
- **Show the real thing while editing** (WYSIWYG): contenteditable with real highlight colors, never raw markup.
- **Settings persist like theme**: view mode, filters, toggles → `localStorage` and restored on refresh; data cached locally for instant paint, replaced when Supabase answers.
- **Position = rank.** Any ordered list: drag to reorder, rank renumbers 1..N, PATCH only changed rows.
- **No wasted space**: no empty chart margins, no empty-state clutter, fixed-width text areas wrap (never horizontal scroll; vertical only).
- **Cleanup**: delete mockups/test files; mockups auto-open in browser.

## Modals (add/edit)
Structure: `header` (tinted bg + 1px bottom border, title 14px/700, ✕ at right) → `body` (scrolls, `padding:18px 20px`, fields `gap:16px`, label→input `gap:6px`) → `footer` (pinned, tinted, top border, `padding:12px 20px`).
- Footer order: destructive (Delete, red text, left) · secondary fields (Rank, Focus flag) · spacer · Cancel (outlined) · Save (primary, `var(--accent)`, rightmost).
- Width ≤ 680px; height `min(88vh,820px)` for long-text modals; the main text area `flex:1` so extra height goes to notes.
- Labels 11px/700 muted, sentence case (no uppercase); optional hints 10.5px muted inline after the label. Tools for a field (e.g. highlight swatches) sit **right-aligned in that field's label row**.
- Inputs: radius 10, `padding:10px 12px`, subtle tinted fill, focus = accent border + 3px accent ring.
- Keys: Enter moves to next field (title→subtitle→notes), Enter in notes = newline, ⌘/Ctrl+Enter saves, Esc closes (stopPropagation on all), outside-click closes only if mousedown started outside (see tasks-ui.md). Paste = plain text.
- Delete = arm-and-confirm ("Delete?" within 3s), no extra dialog.
- Validation: red border flash on the empty required field; never an alert().

## Cards & lists
- Card: radius 14, border `rgba(120,113,145,.22)`, tint `rgba(120,120,140,.05)` (visible in light AND dark); hover lifts 2px + shadow. Focus/important = amber left accent + amber border.
- Grid: `repeat(auto-fill,minmax(250px,1fr))` gap 12. Card view = title + subtitle only; list view = everything.
- Drag: purple insertion bar at the drop edge (vertical bar in grid, horizontal in list); dragged item at 40% opacity. Disable drag when a filter hides items.
- Actions (★ ✎) top-right, muted until hover/on.

## Color & highlight
- Accent = `var(--accent)` (theme-driven) for primary buttons/focus. Amber `#f5a524` = focus/important flag. Red only for destructive.
- Highlight palette (pastel, dark text on them): yellow #fdf1a6, pink #fbc9dc, green #c5ecd0, blue #c4e0fb, purple #dccdf8, orange #fed7b0. Same in dark mode (text stays dark).
- Dark mode is mandatory: every new component checked in `body.dark` (solid tooltips/modals, muted fills, lighter secondary text). See dark-mode.md.

## Charts & tooltips
- Details on hover in a solid tooltip with key numbers bold/colored. Use `data-stip` for custom chart tooltips (core.js owns global `[data-tip]` — using it double-shows).
- Chart toggles (e.g. Bonus) are real switches, default to the simplest view. "Today" = dotted line, no label; current period = green outline.

## Tooling gotchas
- Bump `?v=` in index.html + `_BUILD` + version.json whenever js/css change (use `sed -i ''`).
- Test UI with a standalone HTML in repo root served by `python3 -m http.server`; stub `st`/`sbReq`; screenshot light + dark; delete after.
- New table = migration with owner-only RLS + `table_versions` trigger; new column = migration file, tell Sam to run it.

## Apple HIG sources (where these rules come from)
Researched 2026-12-23; only claims actually seen in the cited pages. Re-check the live pages before relying on exact numbers.
- **Min text size** — macOS 10pt, iOS 11pt; widgets keep ≥11pt; avoid Ultralight/Thin/Light, prefer Regular→Bold. → Accessibility https://developer.apple.com/design/human-interface-guidelines/accessibility · Typography https://developer.apple.com/design/human-interface-guidelines/typography · Widgets https://developer.apple.com/design/human-interface-guidelines/components/system-experiences/widgets
- **Hierarchy via size/weight/color; important items top/leading; negative space, containers or separators group related items; progressive disclosure** → Layout https://developer.apple.com/design/human-interface-guidelines/layout · Typography (above)
- **Hit regions & spacing** — buttons ≥44×44pt (touch); ~12pt padding around bezeled controls, ~24pt around unbezeled → Accessibility, Buttons https://developer.apple.com/design/human-interface-guidelines/buttons
- **Concentric corners** — inner radius + padding = outer radius; continuous corners; capsule = radius half the height → WWDC25 "Get to know the new design system" https://developer.apple.com/videos/play/wwdc2025/356/ · WWDC25 "Meet Liquid Glass" https://developer.apple.com/videos/play/wwdc2025/219/
- **Depth is for hierarchy, not decoration; sheets recede the window behind them; keep glass/effects off the content layer; secondary text for descriptions/footnotes/subtitles** → Materials https://developer.apple.com/design/human-interface-guidelines/materials
- **Contrast** — WCAG AA: 4.5:1 text ≤17pt, 3:1 for ≥18pt or bold → Accessibility.

### Applied so far
- Overview (`#page-overview` scoped, 2026-12-23): card titles 11px, pills 10px, progress stats 10px; row radius 10 (concentric to card r16 − 6px inset); invisible 5px hit halo on `.btn-xs`/`.btn-plus`.
- Principles page + edit modal (2026-12-23): all text ≥11px, 12px card rhythm, 16/20px card padding, ≥30px hit targets (✕ ★ ✎), swatch halo, divider between subtitle and notes in list view, modal = header/body/footer structure.
