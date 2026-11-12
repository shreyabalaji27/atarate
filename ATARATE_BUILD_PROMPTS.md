# Atarate — Build Prompts & Launch Pipeline

Source: screen recording (25 s, 2026-11-06) of a construction-leads platform demo.
Goal: rebuild the same *experience and flow* inside Atarate, adapted to procurement. Do not copy the reference's name, copy, data, or exact layout.

Put this file in the root of the Atarate repo. In VS Code, Claude can then read it directly ("read ATARATE_BUILD_PROMPTS.md and do Prompt 3").

---

## 1. What the recording shows (beat by beat)

| # | Beat | What happens on screen | Atarate equivalent |
|---|------|------------------------|--------------------|
| 1 | Story intro: 3D map | Dark tilted map, thousands of glowing dots rising into spikes; counter ticks "6,641 → 8,562 projects on the map"; spikes turn amber for "early signals" | Tilted region map of buyer demand; spikes = open requirements; amber = requirements raised before any RFQ |
| 2 | Story intro: records tunnel | Camera flies down a corridor of record cards; huge counter "97,936 → 146,421 public records read" with "Four counties, read every day" | "Tenders, POs and supplier filings read" counter |
| 3 | Hand-off | One card ("Needs electricians soon · 23") lifts out of the dark and zooms into its place on the dashboard | One group card ("Needs HVAC suppliers soon") morphs into the Today screen heading |
| 4 | Today dashboard | "A good day to get in early." Stats row (new since last pull / by stage). "Your next introductions" grouped lists; card with score 98/100, tags, location, value, description, linked company, "Why it's here" evidence, **Draft intro** + **Save to pipeline** | Today view: next introductions = matched buyer requirements for the supplier (or matched suppliers for the buyer) |
| 5 | Map view | "Where the next work is", region filter chips (All / A / B / C), dot markers | Market map with region chips |
| 6 | Early view | "173 early parcel timelines" banner; cards for projects still in planning, months before the first permit | "Early demand": requirements in budgeting/planning, before an RFQ exists |
| 7 | Companies view | "94 GCs pulled new commercial permits" – company cards with counts, total value, mini bar chart, recent filings, **Draft intro** | "Buyers with new requirements this month" – company cards |
| 8 | Intro composer | Left: "The reason for this note" (evidence). Right: To / Subject / prefilled body, **Copy text**, **Send**, **Cancel** | Same composer, prototype send (copy / mailto / mark as sent) |
| 9 | Rules in plain English | "Your kind of work." Type or speak a rule ("only commercial jobs over a million") → "Here is what I understood" bullets, "I did not recognize: …", live count "41 projects and 0 introductions", **Apply** / **Back to the defaults** / **Record**; saved in browser | "Your kind of work" for procurement ("only facilities jobs over ₹10 lakh in West region") – local rule parser, no AI API |

Key qualities to keep: calm light UI, dense but readable cards, every number explains itself ("Why it's here"), one primary action per card, instant feedback before anything changes.

---

## 2. Rules for every prompt (paste once at the start of each VS Code session)

```
Context: you are working in the Atarate repo (static HTML/CSS/JS: index.html, css/base.css, css/themes.css, js/data.js, js/app.js, README.md).
Read ATARATE_BUILD_PROMPTS.md sections 1 and 2 first. Then inspect the current files before editing.

Rules:
- Keep plain HTML/CSS/JS. No frameworks, no build step, no API keys, no backend, no external map tiles or CDNs.
- Reuse existing components, theme tokens and the six themes (Swiss, Dark Cinematic, Editorial, Soft, Neo-Brutalist, Industrial), each with light + dark. New UI must use tokens only, no hard-coded colours.
- All data is fictional sample data in js/data.js (Northwind Facilities world). Label prototype behaviour as such in the UI.
- Keep the app runnable after every prompt. Don't rewrite working files; make focused edits.
- Respect prefers-reduced-motion, keyboard focus and contrast.
- When done: run a syntax check (node --check on every js file), open the page in a local server, list what changed, what you verified, and anything not verified.
```

---

## 3. Build prompts (run in order — one milestone each)

### Prompt 1 — Audit and data model
```
Do Prompt 1 from ATARATE_BUILD_PROMPTS.md.
Audit the current app: list routes/views, components, theme tokens, and how data.js is shaped. Then extend js/data.js (do not break existing fields) with:
- regions: 4 fictional regions with id, name, and an SVG path or polygon in a 1000x700 coordinate space.
- requirements: ~150 records { id, title, buyer, region, x, y, stage: "early"|"rfq"|"quoting"|"awarded", category, value, sizeNote, raisedOn, description, evidence:[{ref, date, note}], score 0-100, tags[] }.
- companies: ~20 buyers { id, name, region, licenceNote, contact, requirementsLast30, totalValue, monthlyCounts[6] }.
- groups: introduction groups like "Needs HVAC suppliers soon", "Needs electrical contractors soon", each with a rule that selects requirements.
- stats: recordsRead total and "new since last pull" counts by stage.
Generate the records with a small deterministic seeded generator in data.js rather than typing 150 objects by hand.
Report the data shape at the end in under 15 lines.
```

### Prompt 2 — Today view ("A good day to get in early")
```
Do Prompt 2 from ATARATE_BUILD_PROMPTS.md.
Build/upgrade the Today view:
- Date line, headline "A good day to get in early.", one-line subhead.
- Stats row: new since last pull (big), then counts by stage. Each stat is clickable and filters the list below.
- "Your next introductions": groups from data.js, each a section with title + count badge.
- Requirement card: region · area eyebrow, score "98/100" top-right, tags, title, value + size, 2-3 line description, linked buyer block (name, licence note, contact), "Why it's here" with evidence refs, actions: primary "Draft intro", secondary "Save to pipeline" (toggles, persists in localStorage, shows count in sidebar).
- Hover/focus highlight on the card, empty state when a filter returns nothing, skeleton loading state for ~300ms on first paint.
Must look right in all six themes, light and dark.
```

### Prompt 3 — Intro composer
```
Do Prompt 3 from ATARATE_BUILD_PROMPTS.md.
"Draft intro" opens a composer (side panel on desktop, full screen on mobile):
- Left/top: "The reason for this note" — requirement summary, chips for the address/title and buyer, evidence list.
- Right/bottom: To (prefilled buyer contact), Subject (prefilled from template), Body (prefilled template using requirement + buyer fields, editable textarea).
- Buttons: Copy text (clipboard + toast), Send (prototype: opens mailto: with subject/body AND marks the card "Intro sent" with date in localStorage), Cancel (Esc also closes, focus returns to the button that opened it).
- Focus trap inside the panel, aria-modal, visible focus.
```

### Prompt 4 — Market map + region filter
```
Do Prompt 4 from ATARATE_BUILD_PROMPTS.md.
Add/upgrade a Map view: "Where the next work is".
- Inline SVG map from data.js regions (no external tiles). Requirements as dots at x,y; colour by stage using theme tokens; amber/accent for "early".
- Region chips: All + each region. Chip state syncs with the URL hash (e.g. #/map?region=north) and with the list beside/below the map.
- Clicking a dot selects the card in the list and scrolls to it; hovering shows a small tooltip (title, value, stage).
- Zoom to region on chip click (animated viewBox, instant under reduced motion).
```

### Prompt 5 — Early demand + Buyers views
```
Do Prompt 5 from ATARATE_BUILD_PROMPTS.md.
1) "Early demand" view: banner card "N early requirement timelines" (dark accent block, short explanation that timing isn't guaranteed), then cards for stage=early with a "Draft intro to representative" action and "Save to pipeline".
2) "Buyers with new requirements" view: banner "N buyers raised new requirements in the last 30 days", grid of company cards: name, region, licence status pill, count (30 days), total value, 6-month mini bar chart (pure CSS or inline SVG), 3 most recent requirement refs, "View requirements" link and "Draft intro" button.
Both reuse the card and composer components from Prompts 2-3. Add both to the sidebar nav.
```

### Prompt 6 — "Your kind of work" plain-English rules
```
Do Prompt 6 from ATARATE_BUILD_PROMPTS.md.
Build a Settings/Rules view titled "Your kind of work." Subhead: "Changes apply to every list immediately and are saved in this browser."
- "In your own words" input. As the user types (debounced 250ms), parse locally — no AI API — with a small rule parser in js/rules.js:
  categories/tags (match against data.js vocab, with synonyms), value thresholds ("over a million", "above 10 lakh", "> 5L", "under 50k"), regions ("in north", "north and east"), stages ("early only", "no awarded").
- Show "Here is what I understood" bullets, "I did not recognize: …" for leftover words, and a live preview count: "With this rule: X requirements and Y introductions."
- Nothing changes until Apply. Apply saves to localStorage and every view re-filters instantly. "Back to the defaults" resets.
- "Record" button uses the browser's Web Speech API if available (show a one-line note that the browser's speech service may send audio to its maker); hide the button if unsupported.
- Below: "Where you work" region checkboxes and "Project types" checkboxes that stay in sync with the parsed rule.
Add 10 parser test cases in a tiny tests/rules.test.html (or node script) and run them.
```

### Prompt 7 — Story intro (the cinematic part)
```
Do Prompt 7 from ATARATE_BUILD_PROMPTS.md.
Build a separate route #/story (used for demos and the landing page). The normal app intro stays the existing 0.5-1s logo reveal — do not lengthen it.
Story sequence (~8-10s total, Skip button always visible, Esc/Enter skips, reduced motion = show final frame of each scene for 1s then go to app):
1) Dark scene, small eyebrow + headline "See it before the RFQ goes out." Canvas 2D map: region outlines drawn in perspective (fake 3D tilt via a simple projection, no Three.js), requirements as dots that grow into vertical light spikes by value. Counter under the headline ticks up "N requirements on the map". After 2s, early-stage spikes recolour to amber with label "N early signals, before any RFQ".
2) Records tunnel: CSS 3D (perspective + translateZ) corridor of small record cards (titles from data.js) moving toward the camera; centre counter ticks "records read" with eyebrow "Four regions, read every day".
3) Hand-off: one group label card (e.g. "Needs HVAC suppliers soon · 23") fades in alone, then animates (FLIP technique) into the exact position of that group heading on the Today view, and the app fades in around it.
Use requestAnimationFrame, keep 60fps on a laptop, pause when the tab is hidden. Colours from the active theme's dark tokens.
Add a "Watch the 10-second tour" link in the app header/gallery that opens #/story.
```

### Prompt 8 — Theme and responsive pass
```
Do Prompt 8 from ATARATE_BUILD_PROMPTS.md.
Go through every new view (Today, Composer, Map, Early demand, Buyers, Rules, Story) in all 6 themes x light/dark at 1440px, 1024px, 768px and 390px widths.
Fix: hard-coded colours, contrast below WCAG AA, overflowing cards, map/tooltip clipping, composer layout on mobile, focus outlines missing.
Make sure switching theme keeps the current view, filters, open composer and rule state with no reload.
Report a short table: view x issue x fixed?
```

### Prompt 9 — QA and launch packaging
```
Do Prompt 9 from ATARATE_BUILD_PROMPTS.md.
1) Run node --check on all js files and the rules tests. Start a local server and click through: every nav item, every button, chips, Save to pipeline, composer Copy/Send/Cancel, rules Apply/Reset, theme switch, story Skip. Fix anything broken. Check the console has no errors.
2) Add a visible "Prototype · fictional sample data" footer note.
3) Update README.md: what Atarate is (3 lines), how to run locally (exact commands for Windows and macOS: python -m http.server 8000, or npx serve), the demo script (section 5 of this file), and how to deploy to Netlify/Vercel/GitHub Pages as a static site.
4) Add basic meta tags (title, description, Open Graph image placeholder, favicon from the Atarate logo).
List anything you could not verify.
```

---

## 4. Launch pipeline (how the whole thing gets built)

| Stage | What | Who / tool | Done when |
|-------|------|-----------|-----------|
| 0. Reference | Break down a reference recording into beats (section 1) and map each to Atarate | Claude (chat) | Beat table agreed |
| 1. Foundation | Six themes x light/dark, shared components, logo intro, design gallery (already built) | Claude in VS Code | App runs locally, theme switch works |
| 2. Data | Seeded fictional dataset in data.js (Prompt 1) | Claude in VS Code | Data shape reported, app still runs |
| 3. Core workflow | Today → Draft intro → Save to pipeline (Prompts 2–3) | Claude in VS Code | Can complete one intro end-to-end |
| 4. Discovery views | Map, Early demand, Buyers (Prompts 4–5) | Claude in VS Code | Every card leads to the composer |
| 5. Personalisation | Plain-English rules, local parser, voice input (Prompt 6) | Claude in VS Code | Tests pass, rule changes all lists |
| 6. Story | 10-second cinematic tour + hand-off into the app (Prompt 7) | Claude in VS Code | Plays smoothly, skippable, reduced-motion safe |
| 7. Polish | Theme/responsive/accessibility pass (Prompt 8) | Claude in VS Code + manual review | Issue table all fixed |
| 8. QA + package | Click-through QA, README, meta tags (Prompt 9) | Claude + me | No console errors, README steps work on a clean machine |
| 9. Launch | Deploy static site (Netlify drag-and-drop or GitHub Pages), record a 25-s demo, share link | Me | Public URL works on phone and laptop |
| Later (post-launch) | Real data ingestion (tenders/PO feeds), accounts, real email sending, backend | Separate phase | Only after demo feedback |

Working habit per stage: one prompt → run it → check in browser → commit to git (`git add . && git commit -m "Stage N: ..."`) → next prompt. If a prompt breaks something, `git restore .` and re-run with the error message.

---

## 5. 25-second demo script (to recreate the recording)

1. 0–4 s — Open #/story. Map spikes rise, counter ticks; amber "early signals".
2. 4–7 s — Records tunnel, counter climbs.
3. 7–9 s — "Needs HVAC suppliers soon" card lands on Today.
4. 9–13 s — Hover the 98/100 card, show "Why it's here", click **Draft intro**, show prefilled email, **Copy text**.
5. 13–16 s — Map view, click a region chip, map zooms.
6. 16–19 s — Early demand banner → Buyers grid.
7. 19–25 s — Rules: type "only facilities jobs over 10 lakh", show "Here is what I understood" + live count, **Apply**, jump back to Today showing the filtered list.

Record at 1440×900 (or phone width 390 for a vertical clip), Soft or Swiss theme, light mode.
