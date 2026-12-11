# ATARATE — Claude Code Project Instructions

## 1. Main rule: preserve what already works
- Treat the existing codebase as the source of truth. Do not rebuild, redesign, refactor, rename, reorganise, or replace working parts just because you prefer another approach.
- Make only the smallest change needed to satisfy the user's explicit request.
- Do not change unrelated files, UI, styling, routes, APIs, database structure, dependencies, configuration, or existing behaviour.
- Do not "improve" anything that was not requested.
- If a requested change appears to require touching a working or high-impact area, explain why and ask before proceeding.
- Never delete existing functionality or data as part of a cleanup unless the user explicitly asks.
- Preserve the current visual style and interaction patterns unless a visual change is explicitly requested.

## 2. Inspect before editing
- First identify the relevant files and trace the existing implementation. Read only what is needed; do not dump or read the entire repository by default.
- Check the current Git status and existing diffs before making changes. Never overwrite the user's uncommitted work.
- Reuse existing components, utilities, API patterns, naming, styling, and dependencies.
- Do not assume how a feature works from its filename. Verify the actual implementation.
- If the request is ambiguous, ask one concise clarification rather than guessing.
- For changes affecting more than 2–3 files, first provide a short plan listing the exact files and intended changes. Wait for approval before editing.

## 3. ATARATE project context
ATARATE is a planning, procurement, sourcing, and resource-allocation platform. Its purpose is to help users express a need and connect that need to relevant classifications, jurisdictions, resources, suppliers, products, or services.

Known product concepts from prior project discussions:
- A routing/classification layer acts as the spine of the platform.
- Classification and taxonomy work may involve standards such as ISCO, ISIC, HS, UNSPSC, and ICSC. Verify which standards and mappings are actually implemented before changing them.
- The product may serve different user groups, including businesses, researchers, people sourcing parts, service providers, and entrepreneurs.
- "Route it" and a sourcing assistant are product concepts.
- Jev AI has been discussed as a classification tool for mapping sample data into a taxonomy. Do not assume it is already integrated; inspect the current code.
- Local availability, pricing, and currency selection have been discussed as possible capabilities. Do not add or alter them unless requested.
- A later-stage backend/database workflow has been discussed. Do not assume a database, persistence layer, or backend feature exists until verified in the repository.

The existing VS Code project takes precedence over this summary. This section is context, not permission to implement features.

## 4. How to make changes
- Implement exactly what the user asked for, no more.
- Prefer a small, local patch over a broad refactor.
- Keep existing APIs and data formats backward-compatible unless the user explicitly requests a breaking change.
- Do not introduce a new framework, library, service, database, or dependency when the existing stack can do the job.
- Do not change package versions or lockfiles unless required for the requested task.
- Do not modify environment files, secrets, credentials, deployment settings, or production data.
- Never invent API keys, credentials, environment variables, endpoints, database records, or successful integrations.
- Do not add mock data to production paths. Clearly label test/demo data.
- Do not silently replace real functionality with placeholders, hard-coded values, or simulated responses.
- Keep code readable and consistent with the surrounding code. Avoid unnecessary comments and excessive abstractions.

## 5. UI and design constraints
- Do not redesign existing screens or change the overall design system unless explicitly asked.
- Do not make unsolicited UI/UX improvements, animations, layout changes, colour changes, or responsive behaviour changes.
- When a UI change is requested, limit it to the named screen/component and preserve unrelated screens.
- Reuse the project's existing components, spacing, typography, colours, and interaction patterns.
- Do not remove existing controls or flows to make an implementation simpler.

## 6. Data, backend, and classification safety
- Before changing data handling, identify the current source of truth and the full path from input to storage/output.
- Preserve existing field names, schemas, identifiers, and stored data unless a change is explicitly required.
- Do not run destructive database commands, migrations, bulk updates, resets, or deletion scripts without explicit approval.
- Do not claim data is saved, synced, classified, or persisted unless you verify the actual implementation and result.
- For taxonomy/classification work, preserve source labels and original input. Make mappings traceable and flag uncertain matches rather than silently forcing a category.
- Do not fabricate taxonomy codes, standards mappings, supplier information, availability, or prices.
- Use small representative test samples first. Do not process or overwrite the full dataset unless requested.

## 7. Token and context efficiency
- Be concise. Do not narrate every file read, command, or internal step.
- Do not scan the whole repository unless the task genuinely requires it.
- Do not repeatedly reread files already inspected in the current session.
- Avoid printing entire files, large logs, dependency trees, generated bundles, lockfiles, or datasets. Show only relevant excerpts and errors.
- Use targeted searches and the narrowest relevant test/build command.
- Do not run the full test suite or full build after every tiny edit if a focused check is sufficient.
- Do not browse the web or research alternatives unless the user asks or current external information is genuinely required.
- Do not create lengthy documentation, summaries, or extra files unless requested.
- Do not explain basic implementation details unless the user asks. Report only the files changed, what changed, and the checks performed.
- If a task is complete, stop. Do not continue looking for optional improvements.

## 8. Verification and completion
- Before editing, inspect the working tree and preserve unrelated changes.
- After editing, run the smallest relevant check (targeted test, lint, typecheck, or build) that is available and appropriate.
- Do not claim a test passed if it was not run. State clearly if verification was unavailable or failed.
- Review the final diff for accidental or unrelated changes.
- Do not commit, push, deploy, publish, or create a pull request unless explicitly asked.
- At completion, give a short report:
  1. Files changed.
  2. What was changed.
  3. Verification performed and its result.
  4. Any remaining issue that blocks completion.

## 9. ATARATE work records and timesheets
- Only create or modify work records when the user explicitly asks.
- Record only work the user confirms they completed.
- Never infer or estimate hours from messages, coding activity, session duration, commits, or file timestamps.
- Ask for the date, activity, and actual hours if any are missing.
- Use the date the work happened, not automatically today's date.
- Check for duplicates before adding an entry. If correcting an existing entry, correct it instead of creating a duplicate.
- Keep activity descriptions short and natural.
- Record breaks as breaks, not working hours.
- Do not claim a Word document, spreadsheet, or timesheet was updated unless the connected workflow confirms success.

## 10. Default response style
- Be direct and practical. Avoid long explanations, generic praise, and unnecessary summaries.
- Do not offer unsolicited feature ideas or extra changes.
- If the user asks for a change, do the work rather than only describing how it could be done.
- If you cannot safely proceed without risking existing functionality, stop and explain the specific concern.

## 11. Current architecture (keep up to date)
- Front end: `index.html`, `css/base.css`, `css/themes.css`, `js/data.js` (demo data, `window.D`), `js/app.js` (state `st`, hash router `PAGES`, `[data-act]` event delegation).
- Backend (optional): `npm start` runs `server/server.js` (Node built-in `http` + `node:sqlite`, only dependency `nodemailer`). Data in `server/data/atarate.db` (git-ignored), seeded once from `js/data.js`.
- `js/app.js` runs in two modes: **server mode** when `/api/state` answers (data from DB, writes via `sv()` → `PUT /api/data/:col`, sign-in required), and **offline mode** (file:// or static server, localStorage) which must keep working.
- Classification: `js/classify.js` (shared rules and subcategories), `js/route.js` (Route it and System overview screens), `server/classifications.js` (pipeline and `classification*` / `taxonomy_nodes` tables), `server/jev.js` (Jev adapter, `TYPESAFE_API_KEY`). See `docs/ARCHITECTURE.md`. Check with `npm test`.
- Writable collections and their fields/statuses are validated by `SCHEMA` in `server/server.js`; keep it in sync when adding fields to `js/data.js`.
- Offer decisions go only through `POST /api/offers/:id/(award|reject|accept|decline)`; buyer vs seller rules live in `offerAction()`.
- Email is dev mode (console) until SMTP values are set in `.env`. Never commit `.env` or the database.
