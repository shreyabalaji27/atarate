# Atarate (prototype)
Static HTML/CSS/JS. No install, no API keys. Fictional demo data (Northwind Facilities), saved in browser localStorage only.

## Run
Double-click `index.html`, or for a local server (from this folder):
- `python3 -m http.server 8000` (or `python -m http.server 8000` on Windows), then open http://localhost:8000

## Use
- Style: dropdown in the top bar, or **Design gallery** (sidebar) to compare styles on Dashboard / Requirement / Quotes, open Full screen, and **Set as default**.
- Light/dark: sun/moon button (independent of style; follows system theme on first visit).
- Intro shows once (~0.9s, Skip button). Replay: add `?intro=1` to the URL. Reset all data: clear site data in browser.

## Customize
- `css/themes.css`: each style has a shape block (fonts, radius, border width, spacing) and light/dark colour blocks. Edit the CSS variables.
- Default style: gallery button, or change `ld('style','swiss')` in `js/app.js`.
- Sample data: `js/data.js`.

## Limits
Prototype only: no backend, auth, or real procurement logic. Mobile uses a fixed icon rail for the sidebar.

## Modules (Today, Board, Yours, Money, Market)
Sidebar follows the Atarate structure: Today, Board; Yours (Raised by us, Quoted, Starred); Money (Approvals, Orders, Goods receipt, Invoices, Exceptions, Commitments, Programmes, Buying groups); Market (Supply, Suppliers, Route it, Chains, Classes); plus Your record, How it works, Settings, Design gallery.
Shortcuts: `C` new requirement, `Ctrl/Cmd+K` focus search. "Route it" is a local keyword demo, not AI.
