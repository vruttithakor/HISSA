# HISSA — Social Group Expense & Money Management Platform

**Tagline:** *Money talks. Friendship stays.*

HISSA is a full-stack FinTech SaaS prototype designed for roommates, hostel students, PG residents, travelling groups, and everyday friends to record shared expenses in seconds, settle debts in fewer transfers, manage common funds, track recurring bills, and keep friendships transparent.

---

## Key Features Implemented

- **Public Landing Page (`/`)**: Hero with live interactive split preview, How It Works, Ecosystem Features, Use Cases, Pricing tiers (Free, HISSA Plus, HISSA for PG Owners), FAQ, and 1-click Demo launcher.
- **Authentication (`/login`, `/signup`, `/forgot-password`)**: Password hashing (`bcryptjs`), HTTP-only JWT session cookies (`jose`), forgot/reset password token flow, profile editing, privacy & notification controls, account deletion, and 1-click demo accounts.
- **Personalized Dashboard (`/dashboard`)**: Live KPI metrics computed directly from database records (Total I Owe, Others Owe Me, My Monthly Spending, Total Group Spending), Recharts Monthly Expense Trend & Category Breakdown, Pending Requests, Upcoming Recurring Bills, Contribution Reminders, and Smart Insights.
- **Group Management (`/groups`, `/groups/[id]`, `/join/[code]`)**: 8 group types (Hostel, PG, Roommates, Friends, Family, Travel, Office, Custom), invite codes & shareable join links, Admin/Member role controls, mid-month stay day weights, group settings, group closure, and CSV/JSON exports.
- **Expense Management (`/expenses`, Quick Add Modal)**:
  - Single payer & **multiple payers** support.
  - All **6 split methods**: Equal, Unequal, Percentage, Exact Amount, Share/Day Weight, and Selected Members — strictly validated in integer paise.
  - Guest participant notes, absent toggles, receipt attachments, edit/cancel/dispute flows, and per-expense audit trails (`ActivityLog`).
  - Offline expense queue (`localStorage`) with automatic sync on reconnect.
- **Automatic Settlement Engine (`/groups/[id]?tab=settlements`)**: Exact zero-sum paise balances (`computeGroupBalances`) + minimum-cash-flow settlement suggestions (`suggestMinimumSettlements`) clearly separated from confirmed settlements.
- **Payment Requests (`/requests`)**: Request money, Accept/Reject/Cancel, Mark Payment Made (UTR + unverified attachment notice), Confirm Receipt (auto-records group settlement), and Dispute tracking.
- **Personal Lending & Borrowing (`/lending`)**: Direct P2P loans with dual confirmation and partial/full repayment history, kept separate from group tabs.
- **Group Contributions & Common Fund (`/funds`)**: Virtual accounting ledger with Daily/Weekly/Monthly/Fixed/Custom rules, overpayment credits, and member-approved withdrawal requests.
- **Recurring Expenses (`/recurring`)**: Schedule rent, Wi-Fi, electricity, water, or subscriptions; 1-click "Log Now" advances due date automatically.
- **Travel Management (`/travel`)**: Trip destinations, dates, estimated budgets vs actual spend, multi-currency conversion (`INR`, `USD`, `EUR`, `GBP`, `AED`, `THB`, `SGD`), category breakdown, and printable settlement reports.
- **Smart Features & AI Suite (`/insights`, `/assistant`, Quick Add Modal)**:
  - **AI Expense Assistant (`/assistant`)**: Read-only conversational chatbot backed by `@google/genai` (`gemini-2.5-flash`) with OpenAI and deterministic ledger fallbacks, querying only the logged-in user's authorized groups.
  - **Smart Expense Entry (`/api/ai/parse-expense`)**: Natural-language & voice parser (e.g., *"I paid ₹2000 for dinner for four friends"*) extracting amount, description, category, participant count, and split method for user review before saving.
  - **AI Receipt Scanner (`/api/ai/scan-receipt`)**: Gemini Vision & OCR receipt parser extracting merchant, date, total amount, line items, and category for user confirmation before saving.
  - **AI Insights Dashboard (`/insights`)**: Month-over-month category comparison charts, database-verified AI insights, Smart Budget Recommendations with 1-click apply & overspending alerts, and Smart Settlement Assistant showing post-settlement zero balances.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Recharts, Lucide Icons
- **Backend & AI:** Next.js Route Handlers (Node.js), Zod validation, `bcryptjs` + `jose` JWT sessions, `@google/genai` (Gemini API with deterministic offline fallbacks)
- **Database:** Prisma ORM (`prisma/schema.prisma`) with SQLite (`dev.db`) for zero-config local execution and PostgreSQL production schema parity
- **Testing:** Vitest (unit/accounting tests) + Playwright (E2E browser tests)

---

## Demo Credentials

Click **Explore Demo** on the homepage or use any seeded account on `/login` (password for all demo accounts: **`Demo@1234`**):

- **Neev Patel (Primary Demo):** `neev@hissa.app` / `Demo@1234`
- **Rahul Sharma:** `rahul@hissa.app` / `Demo@1234`
- **Ananya Iyer (Goa Trip Admin):** `ananya@hissa.app` / `Demo@1234`
- **Jay Verma:** `jay@hissa.app` / `Demo@1234`

Demo invite codes you can test on **Join with Code**: `HSA-304FLT`, `HSA-GOA26`, `HSA-BLKB9`.

---

## Quick Start (Clean Environment)

### Prerequisites
- Node.js 20+ (LTS recommended) and npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env
```
*(On Windows PowerShell: `Copy-Item .env.example .env`)*

### 3. Initialize Database & Seed Demo Data
```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

### 4. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Running Tests

```bash
# Unit & financial calculation tests (Vitest)
npm test

# Production build check
npm run build

# End-to-end tests (Playwright, with app running on localhost:3000)
npx playwright test
```

---

## Documentation
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Features, Known Limitations & Roadmap](docs/FEATURES.md)
