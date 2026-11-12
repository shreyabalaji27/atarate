# Atarate (prototype)
HTML/CSS/vanilla JS front end with an optional Node.js + SQLite backend. Fictional demo data (Northwind Facilities).

## Run
**With the backend (accounts, database, email codes):** needs Node.js 22.13 or newer.
1. `npm install`
2. Optional: copy `.env.example` to `.env` and fill in the SMTP settings. Never commit `.env`.
3. `npm start`, then open http://localhost:8000

Without SMTP settings the server runs in **dev mode**: sign-in codes and confirmation emails are printed in the server console, not sent.
The database file is `server/data/atarate.db` (git-ignored). It is created and seeded from `js/data.js` on first run; delete it to start over.

**Offline (no backend):** double-click `index.html`, or `python -m http.server 8000`. Data is then saved in browser localStorage only, with no sign-in.

## Accounts and offers (backend mode)
- Create an account as a **buyer** (your company) or **seller** (one of the suppliers). A 6-digit code is emailed to confirm the address, with a notice of what data is stored and why; a second email confirms the account.
- Every sign-in needs password + emailed code (2-step). Sessions last 8 hours (httpOnly cookie).
- Anyone can browse. Changing data needs sign-in. Buyers award or reject quotes (and edit requirements, approvals, receipts, exceptions); the awarded seller accepts or declines. Declining cancels the PO, withdraws its approval and reopens the requirement.
- Each decision sends a confirmation email to the person who made it and notifies the other side.
- **Your record** shows the stored profile, emails sent and your logged actions.

## Backend files
- `server/server.js`: HTTP server, static files (only `index.html`, `css/`, `js/`), JSON API under `/api`, auth, validation, offer rules.
- `server/db.js`: SQLite schema (`users`, `codes`, `sessions`, `records`, `audit`, `emails`) and first-run seed.
- `server/mail.js`: SMTP via nodemailer, or dev-mode console output.
- Passwords: salted scrypt hashes. Codes: hashed, 10-minute expiry, 5 attempts. Session tokens: stored hashed. Auth endpoints are rate-limited; cross-site writes are refused.

## Use
- Style: dropdown in the top bar, or **Design gallery** (sidebar) to compare styles on Dashboard / Requirement / Quotes, open Full screen, and **Set as default**.
- Light/dark: sun/moon button (independent of style; follows system theme on first visit).
- Intro shows once (~0.9s, Skip button). Replay: add `?intro=1` to the URL. Reset all data: clear site data in browser.

## Customize
- `css/themes.css`: each style has a shape block (fonts, radius, border width, spacing) and light/dark colour blocks. Edit the CSS variables.
- Default style: gallery button, or change `ld('style','swiss')` in `js/app.js`.
- Sample data: `js/data.js`.

## Limits
Prototype: demo data only, no real procurement logic, no password reset yet, single organisation. Not yet deployed (run locally). Mobile uses a fixed icon rail for the sidebar.

## Modules (Today, Board, Yours, Money, Market)
Sidebar follows the Atarate structure: Today, Board; Yours (Raised by us, Quoted, Starred); Money (Approvals, Orders, Goods receipt, Invoices, Exceptions, Commitments, Programmes, Buying groups); Market (Supply, Suppliers, Route it, Chains, Classes); plus Your record, How it works, Settings, Design gallery.
Shortcuts: `C` new requirement, `Ctrl/Cmd+K` focus search. "Route it" is a local keyword demo, not AI.
