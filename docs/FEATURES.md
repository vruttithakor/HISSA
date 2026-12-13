# HISSA Feature Documentation, Known Limitations & Roadmap

## 1. Implemented Modules

| Module | Route / API | Capabilities |
| :--- | :--- | :--- |
| Landing & Pricing | `/` | Hero interactive split calculator, How It Works, Ecosystem overview, Use Cases, Pricing (Free, HISSA Plus, PG Owners), FAQ |
| Auth & Profile | `/login`, `/signup`, `/forgot-password`, `/settings`, `/api/auth/*` | Registration, login, logout, reset token flow, 1-click demo switcher, profile & UPI ID, theme/privacy/notification prefs, account deletion |
| Dashboard | `/dashboard`, `/api/dashboard` | Real-time KPIs, Recharts Monthly Trend & Category Donut, quick actions, pending requests, reminders, insights |
| Groups & Ledger | `/groups`, `/groups/[id]`, `/join/[code]`, `/api/groups/*` | 8 group types, invite codes/links, Admin/Member roles, mid-month stay weights, settlements, CSV/JSON export, audit logs |
| Expenses | `/expenses`, Quick Add Modal, `/api/expenses/*` | 6 split methods, single/multi-payer, multi-currency conversion, voice/NLP entry, receipt upload + OCR text parser, duplicate warning, dispute/cancel |
| Settlements | `/groups/[id]?tab=settlements`, `/api/settlements` | Minimum-transaction debt simplification + confirmed payment recording |
| Payment Requests | `/requests`, `/api/requests/*` | Full state machine (`PENDING`, `ACCEPTED`, `REJECTED`, `PAYMENT_REPORTED`, `CONFIRMED`, `DISPUTED`, `CANCELLED`), unverified screenshot notice |
| Personal Lending | `/lending`, `/api/loans/*` | Lent/Borrowed tracking, dual confirmation, partial/full repayments |
| Common Funds | `/funds`, `/api/funds/*` | Daily/Weekly/Monthly/Fixed/Custom rules, overpayment credits, withdrawal requests & member approvals |
| Recurring Bills | `/recurring`, `/api/recurring/*` | Weekly/Monthly/Quarterly/Yearly bills, 1-click log & auto-advance next due date |
| Travel | `/travel` | Trip destinations, dates, budget progress bar, category breakdown, printable settlement report |
| AI Insights Dashboard | `/insights`, `/api/ai/insights`, `/api/budgets` | Monthly trends, category MoM comparison chart, AI explanations grounded in DB figures, smart budget recommendations & alerts, smart settlement assistant |
| AI Expense Assistant | `/assistant`, `/api/assistant` | Read-only Gemini AI chatbot scoped to user's authorized groups with deterministic ledger fallback |
| Smart Entry & Receipt Scanner | Quick Add Modal, `/api/ai/parse-expense`, `/api/ai/scan-receipt` | Natural-language expense parsing & Gemini Vision receipt extraction with mandatory user review before saving |

## 2. Known Limitations (Prototype Scope)

1. **Email & SMS Delivery**: Password reset tokens and external email invitations are generated in-database and surfaced in the prototype UI rather than dispatched via an external SMTP/SMS gateway.
2. **Receipt OCR**: Uses Gemini Vision (`gemini-2.5-flash`) when `GEMINI_API_KEY` is configured on the server; when offline or without an API key, falls back deterministically to `.txt` receipt parsing and filename heuristics.
3. **Real-Money Payments**: Per compliance guidelines, HISSA does not integrate live UPI payment gateways or hold deposits; settlements and payment confirmations record verified accounting state between friends.
4. **Local Database Default**: Configured with SQLite (`dev.db`) out of the box for instant zero-config local startup; switch `DATABASE_URL` and `provider = "postgresql"` for multi-instance cloud hosting.

## 3. Future Development Roadmap

- **Phase A (Cloud & Real-Time)**: Deploy on Vercel + Supabase PostgreSQL with Supabase Realtime live balance sync across open group tabs.
- **Phase B (Compliant UPI Deep Links & Verification)**: Generate read-only UPI `upi://pay` QR intents with manual/bank-statement reconciliation.
- **Phase C (PG & Hostel Owner Suite)**: Bulk room/bed roster import, automated monthly rent invoicing, and occupancy dashboard for PG operators.
- **Phase D (Mobile PWA & Native Push)**: Service Worker background sync for offline expenses and Web Push reminders for upcoming bills.
