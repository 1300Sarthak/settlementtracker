# SettlementFinder

Find legitimate class-action, consumer, attorney-general, and government refund
settlements you may qualify for — with deadlines, proof requirements, payout
estimates, eligibility rules, and official filing links.

> **Ethics first.** SettlementFinder never encourages false claims, never fabricates
> eligibility, and never auto-submits anything. "No proof required" means *the official
> claim form says proof of purchase is not required* — not that you may file a claim you
> don't qualify for. Only file claims you honestly meet the requirements for.

## Real-data integrity

Every **public** listing must be real and backed by an official source. A listing is
public only when ALL hold (enforced in `lib/ingestion/integrity.ts`, at publish time
**and** re-asserted in the public query): `verificationStatus = verified`, `isPublic`,
`!isTestData`, has an `officialWebsiteUrl` + `lastVerifiedAt`, and (if open) a deadline +
claim form. Demo data ships as hidden **test data** (`isTestData=true`), shown in dev only
with `NEXT_PUBLIC_SHOW_TEST_DATA=true`. Real candidates live in
`data/settlements.verified.seed.json`, import as **needs_review** (never auto-published),
and require a human to confirm the official source is current before publishing.

### Ingestion pipeline (`lib/ingestion/`)

`discover → fetch → classify official source → extract → validate → verify → score →`
human review → **publish**, plus scheduled re-verification. Modules: `fetchService`
(safe fetch + snapshot + content hash), `officialSource` (official vs discovery),
`linkCheck` (HEAD/GET + suspicious-link heuristics), `extractionService` (Phase-6 Claude
prompt with a deterministic **heuristic fallback** when `ANTHROPIC_API_KEY` is unset),
`validation` (deterministic Phase-7 rules), `verification` (evidence cross-check →
verificationStatus), `scoring` (Phase-16 0–100), `jobs` (in-process IngestionJob runner),
`pipeline` (composition), `reverify` (Phase-15). Discovery adapters: FTC + CFPB link to
official case pages (auto-ingested for review); Top Class Actions / ClassAction.org /
Consumer Action are **discovery-only**.

Admin flow: `/admin` (data quality + discovery + JSON import + paste-HTML) → `/admin/review`
(review queue with evidence, validation, link status; Verify / Publish / Reject / Re-check).
The **paste-HTML extractor** is the most reliable path — paste an official page's URL + HTML
and it runs the full extract→validate→verify→persist pipeline (no live crawl needed).

## Stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind v4** — single full-stack app
- **PostgreSQL** + **Prisma 6**
- **Zod** validation, shared between API routes and the LLM extractor
- **Anthropic SDK** for the admin paste-HTML extractor (optional; app runs without it)
- **Vitest** for the logic layer

## Setup

```bash
# 1. Postgres (macOS / Homebrew shown)
brew services start postgresql@14
createdb settlementfinder

# 2. Env — copy the example and set your DB user (often your macOS username)
cp .env.example .env
#   DATABASE_URL="postgresql://<you>@localhost:5432/settlementfinder?schema=public"
#   ANTHROPIC_API_KEY=""   # only needed for the admin extractor

# 3. Install, migrate, seed
npm install
npm run db:migrate      # applies prisma/migrations
npm run db:seed         # loads labeled development settlements + aliases

# 4. Run
npm run dev             # http://localhost:3000
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the app |
| `npm run test` | Run the Vitest logic suite |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm run db:seed` | Load development seed data (clearly labeled, source-linked) |
| `npm run db:studio` | Browse the DB in Prisma Studio |
| `npm run reminders` | Dispatch due reminders (logs + stamps `sentAt`) |
| `npm run reverify` | Close settlements whose deadline has passed |

## Pages

- `/` — search + quick filters + closing-soon
- `/settlements` — full listing with filters & sort
- `/settlements/no-proof` — only settlements where the official source says proof isn't required
- `/settlements/deadlines` — open claims by soonest deadline
- `/settlements/[id]` — full detail, filing checklist, risk/legal block, eligibility wizard
- `/match` — add purchases / import a CSV → match to open settlements
- `/tracker` — saved/filed/tracked claims + reminders
- `/admin` — data-quality dashboard, JSON import, paste-HTML extractor, publish/verify
- `/privacy` — privacy commitments + delete-all-my-data

## API

| Route | Purpose |
|---|---|
| `GET /api/settlements` | List with `q`, `open`, `proof`, `deadline`, `category`, `location`, `sort` |
| `GET /api/settlements/[id]` | One settlement |
| `POST /api/eligibility/score` | Score wizard answers (no DB write) |
| `GET/POST/DELETE /api/tracker` | Manage tracked claims |
| `GET/POST /api/reminders` | List / schedule reminders |
| `GET/POST/DELETE /api/evidence` | Manual purchase evidence |
| `POST /api/evidence/import-csv` | Import a redacted CSV |
| `POST /api/match/run` | Match your evidence to open settlements |
| `POST /api/admin/import` | Bulk import (creates unverified drafts) |
| `POST /api/admin/extract` | LLM extraction from pasted HTML |
| `PATCH /api/admin/settlements/[id]` | Publish / verify |
| `DELETE /api/me/data` | Erase all personal data |

## Architecture notes

- **Pure logic** lives in `src/lib/*` and is unit-tested independently of the DB:
  `eligibility` (scoring), `matching` (evidence→settlement), `ranking`, `dates`,
  `proof` (legally-sensitive proof/no-proof detection), `antiScam`, `redact`, `csv`,
  `dedupe`, `reminders`, `extraction`.
- **Auth is a single implicit local user** (`src/lib/user.ts`). Every per-user route
  already scopes by `userId`, so adding NextAuth/Clerk later means changing only that
  resolver — no schema changes.
- **Settlement data is gated** by `verified` (confirmed against an official source) and
  `published` (visible in public lists). Imports and extractions are never auto-published.

## Data sources & verification

Discovery may use reputable class-action databases, but **all displayed claim data must be
verified against official settlement / administrator / government sources** before
`verified: true`. The admin extractor cross-checks proof determinations and flags
low-confidence or contradictory results for manual review (see `src/lib/proof.ts` and
`src/lib/extraction.ts`). Anti-scam heuristics live in `src/lib/antiScam.ts`.

## Deliberately deferred (MVP scope)

Live web crawler, background queue, S3/encrypted file storage, receipt OCR, Gmail
connect, hosted auth, and email sending. Hooks/fields exist where these plug in.

## Disclaimer

SettlementFinder organizes public settlement information and is **not a law firm and does
not provide legal advice**. Seed data under `prisma/seed.ts` is illustrative development
data, not authoritative claim data.
