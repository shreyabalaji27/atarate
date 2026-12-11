# Classification: design and architecture

## Problem and users
Purchase requests arrive as free text: emails, messages, notes. Before anything can be sourced, someone has to work out what is being asked for, who can supply it and what is missing.

| User | Need |
|---|---|
| Requester | Say it in their own words and be told what else is needed |
| Buyer | A consistent category, the key specifications and a supplier shortlist |
| Reviewer or manager | See how a result was reached and what a person changed |

**Workflow:** paste, classify, check the result and its confidence, correct if needed, create a requirement.

**Why AI helps:** keyword lists miss wording they were not written for. A model can judge meaning, and its score says when a person should look.

## Data flow
```
Browser (js/route.js)
  -> POST /api/classify            sign-in, rate limit, input check (server/server.js)
  -> Jev POST /v1/systemone        server/jev.js: timeout, retries, key from .env
  -> validate answer               only offered options and scores from 0 to 1
  -> pattern rules                 specifications, tags, missing information (js/classify.js)
  -> SQLite                        one transaction (server/classifications.js)
  -> read back as JSON -> Browser
```
If Jev has no key, fails or returns an invalid answer, keyword rules decide instead. The record stores `provider = keyword-rules`, the error, and no confidence score.

## What does what
| Output | Produced by |
|---|---|
| Category, subcategory, request type, urgency, confidence | Jev (fallback: keyword rules) |
| Specifications, tags, missing information | Pattern rules |
| Explanation | Assembled from scores and matched words |

Jev only answers multiple-choice, scale and yes/no questions. It does not write explanations or extract free text, so those are not presented as AI output. A subcategory question is sent for every category in one request, and only the chosen category's answer is read.

Results below 70% category confidence are marked **Needs review**. This threshold has not been tuned against labelled examples.

## Taxonomy
The five classes already in the app (`js/data.js`) are the top level, so supplier matching keeps working. Three subcategories each are defined in `js/classify.js`. This is a prototype taxonomy; it maps to no published standard (ISIC, ISCO, HS, UNSPSC).

## Database
SQLite, in `server/data/atarate.db`. The classification tables are added on start-up; existing tables are unchanged.

| Table | Holds | Links |
|---|---|---|
| `taxonomy_nodes` | Categories and subcategories | `parent_id` to itself |
| `classifications` | Input, current result, confidence, provider, model, status, timestamps | user, category, subcategory |
| `classification_attributes` | Specifications, marked as from rules or the user | classification |
| `classification_events` | Every run and correction: steps, timing, request, response, error, before and after | classification |

Creating a requirement from a result stores the category name in the requirement's optional `cls` field.

## API
All need a signed-in session. Users see only their own records.

| Endpoint | Body |
|---|---|
| `POST /api/classify` | `{ text }` |
| `GET /api/classifications` | |
| `GET /api/classifications/:id` | |
| `POST /api/classifications/:id/correct` | `{ categoryId, subcategoryId, requestType, attributes:[{name,value}], tags:[], note }` |
| `POST /api/classifications/:id/reprocess` | `{ text? }` |
| `GET /api/system` | |

## Technology choices
The existing stack is kept: plain JavaScript, Node's `http` server, `node:sqlite` and the built-in `fetch`. No dependency was added.

## Reliability, security, scale
- 15 second timeout (`JEV_TIMEOUT_MS`); two retries on timeouts, network errors, 429 and 5xx.
- The API key stays on the server. Stored requests do not include it.
- Access control is enforced in server code. SQLite has no row-level security.
- SQLite and the in-memory rate limit suit one server. Running several would need a server database such as PostgreSQL and a shared rate limiter.

## Limits
- Not yet run against the real Jev service: tests use a local stand-in.
- Pattern rules cover common English phrasing and will miss or misread some values.
- Account registration is open, as before: anyone who can reach the server can create an account.
- No deletion or retention policy for submitted text.
- Supplier suggestions are demo data matched by category only.

## Planned, not built
Tuning the threshold on labelled samples, mapping to a published taxonomy, supplier matching on specifications, sharing classifications within a company, PostgreSQL.
