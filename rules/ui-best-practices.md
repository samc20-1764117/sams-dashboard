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

## Clean & sleek checklist (researched 2026-12-23 — every new/restyled UI must pass)
1. **Hierarchy from layout, not decoration.** Group with whitespace/spacing first; add a divider or tint only if grouping still reads unclear. Never border AND shadow AND fill the same element — pick hairline border OR soft shadow. (Apple WWDC25 "Get to know the new design system" — hierarchy via layout/grouping, not extra backgrounds/borders; scroll-edge effects replace hard dividers.)
2. **Simple ≠ hidden.** Include only what's necessary and keep important things close, but don't hide controls just to look minimal; removing status info costs usability. (HIG Design principles; WWDC17 Essential Design Principles; WWDC26 Principles of great design.)
3. **One accent, color with meaning.** Color sparingly: symbols/text get color, not the backgrounds of many controls. Idle UI neutral; color appears for meaning/state (hover, active, status). (HIG Color / Liquid Glass.)
4. **Contrast ≥4.5:1 (aim 7:1 for small text), checked in BOTH light and dark.** Use semantic tokens (`--text`, `--muted`), never reuse a border/separator color as text. (HIG Color, Accessibility.)
5. **Motion has a job.** Brief, subtle, never the only signal, never blocks the next action; skip motion on very frequent interactions; ambient motion minimal. (HIG Motion.) Our budget: ≤0.2s ease-out for hover/lift/reorder; no looping/idle animation.
6. **Content layer solid & quiet; controls float.** Glass/blur only on controls & navigation (dock, sidebar, tooltips); cards/content stay near-solid. Never glass on glass. (HIG Materials.)
7. **Concentric radii** — inner radius = outer radius − padding; one radius scale (card 16, control 10–12, chip 999). (WWDC25 356/219.)
8. **Spacing scale** — use 4/8/12/16/20/24 only; same padding for same component everywhere. (8-pt grid is a common convention — not sourced from Apple here.)
9. **Type scale** — min 11px UI text (10px absolute floor for tertiary labels), 3 sizes per component max (title / secondary / meta), regular→bold weights only. (HIG Typography/Accessibility.)
10. **Fewer words.** Every label earns its place; icon + tooltip beats long text. (HIG Writing.)
11. **Details on demand.** Progressive disclosure: summary visible, detail on hover/click (cards→notes, tooltips). (HIG Layout.)
12. **Test before saying done:** screenshot light + dark; keyboard path works; hit targets ≥28px.

### Sources
HIG: [Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles) · [Color](https://developer.apple.com/design/human-interface-guidelines/color) · [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode) · [Motion](https://developer.apple.com/design/human-interface-guidelines/motion) · [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) · [Layout](https://developer.apple.com/design/human-interface-guidelines/layout) · [Writing](https://developer.apple.com/design/human-interface-guidelines/writing). WWDC: [25/356](https://developer.apple.com/videos/play/wwdc2025/356/) · [25/219](https://developer.apple.com/videos/play/wwdc2025/219/) · [17/802](https://developer.apple.com/videos/play/wwdc2017/802/) · [26/250](https://developer.apple.com/videos/play/wwdc2026/250/). Non-Apple (opinion, lower weight): [Adobe XD minimalism](https://blog.adobe.com/en/publish/2016/11/30/xd-essentials-the-art-of-minimalism-in-app-design), [Appian avoiding clutter](https://docs.appian.com/suite/help/22.3/sail/ux-avoiding-clutter.html).
