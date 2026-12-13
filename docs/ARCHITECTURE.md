# HISSA Architecture Overview

## 1. System Architecture

HISSA is built on a unified **Next.js 15 App Router** architecture combining React Server Components, Client interactive workspaces, Zod-validated API Route Handlers, and a relational **Prisma ORM** data layer.

```
[ Browser / Mobile UI ]
   ├── Public Pages (/, /login, /signup, /forgot-password, /join/[code])
   ├── Protected App Shell ((app)/dashboard, /groups, /expenses, /requests, /lending, /funds, /recurring, /travel, /insights, /settings)
   └── Offline Expense Queue (localStorage -> auto-syncs to /api/expenses)
          │
          ▼  HTTPS + HTTP-only JWT Cookie (jose)
[ Next.js API Route Handlers (/api/*) ]
   ├── Auth & Profile Guard (getSessionUser / requireUser / requireGroupMembership)
   ├── Zod Schema Validation (src/lib/validation.ts)
   ├── Financial & Split Engine (src/lib/money.ts — integer paise)
   ├── Authorized AI Context Builder (src/lib/ai-context.ts)
   ├── Server-Side Gemini AI & Fallbacks (src/lib/ai.ts + src/lib/smart.ts)
   └── Ledger Aggregator (src/lib/ledger.ts)
          │
          ▼  Prisma Client (Transactional $transaction)
[ Relational Database ]
   ├── Local Prototype: SQLite (prisma/dev.db)
   └── Production Target: PostgreSQL (Supabase / Neon / Vercel Postgres)
```

## 2. Financial Accounting Invariants

1. **No Floating-Point Arithmetic**: All amounts are converted at input boundaries (`toPaise`) and stored as integer minor units (`Int`, e.g., ₹100.50 = `10050` paise).
2. **Exact Apportionment**: Proportional splits (`EQUAL`, `SHARES`, `PERCENTAGE`, `SELECTED`) use `BigInt` multiplication and Hamilton's largest-remainder apportionment (`allocateByWeights`) so `sum(splits) === expense.amountPaise` in every case.
3. **Zero-Sum Group Ledger**: Every `ACTIVE` expense enforces `sum(payers) === amountPaise === sum(splits)`. Confirmed settlements add `+amountPaise` to the payer and `-amountPaise` to the receiver. Therefore, `sum(memberBalances) === 0` always holds.
4. **History Preservation**: Editing, cancelling, or disputing an expense logs an entry in `ActivityLog` and recalculates balances without destroying historical records.
5. **Virtual Common Fund**: Group funds operate strictly as transparent accounting ledgers (`isVirtualLedger: true`) and never claim custody of real funds.

## 3. Security & Authorization

- Passwords hashed with `bcryptjs` (10 salt rounds).
- Sessions stored in `httpOnly`, `sameSite=lax` signed JWT cookies (`HS256` via `jose`).
- Every group, expense, fund, recurring, and settlement endpoint verifies active `GroupMember` membership (and `ADMIN` role for member removal, role updates, or group settings).
- Rate limiting applied to registration, login, and password-reset endpoints.
- Read-only HISSA Assistant cannot mutate any database state or confirm payments.
