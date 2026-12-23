# Axiora SMART POS

**The AI-native business OS for Sri Lankan SMBs.** One mobile-first product for the till, stock, credit, suppliers, customers, staff and a daily brief that turns the numbers into three actions.

![Dashboard](screenshots/white-empty-dashboard.png)

<p align="center"><img src="screenshots/white-login-mobile.png" width="280" alt="Mobile sign in" /> &nbsp; <img src="screenshots/white-landing.png" width="640" alt="Axiora landing page" /></p>

## What is built

| Area | What works |
|---|---|
| **POS** | Barcode/search, ZXing camera fallback, product tiles, stock-guarded cart, split payments, cash/card/LankaQR/credit, debit/credit + Visa/Mastercard/Amex, change, customer, printable 80/58mm receipt, WhatsApp receipt |
| **Inventory** | Product CRUD, categories, SKU/barcode, cost/price/margin, stock ledger, no-oversell guard, low/out-of-stock, reorder levels, counts, archive, CSV export |
| **Purchasing** | Supplier CRUD, payment terms, lead times, purchase receiving, status updates, part-payments, cost updates, stock movements, payables |
| **Credit / naya potha** | Customer credit limits enforced at sale time, charges, payments, aging, overdue view, WhatsApp reminders, ledger |
| **Customers / CRM** | Profiles, phone, consent, loyalty points, purchase history, credit balance, CSV export |
| **Invoices & quotes** | Invoice/quotation builder, tax lines, statuses, due dates, printable A4 document |
| **Team** | Employee CRUD, roles, salary/commission, attendance corrections, leave balances/approval, payroll runs and manager-created logins |
| **AI** | User-triggered Daily Brief, grounded chat with real product/stock/credit data, localized news analysis, daily/monthly usage charts and plan limits |
| **Money** | Sales, other income, expenses, card/debit/credit mix, VAT collected, bill history |
| **Context** | User-selected district weather with hourly 3pm rain, English/Sinhala/Tamil news |
| **Personalisation** | Trade presets for salon, restaurant, hotel, grocery, pharmacy and more; custom catalog labels, units, categories and sidebar modules; service/package items without stock |
| **Module settings** | Separate settings for Sell, Catalog, Customers/Credit, Team, Suppliers, Money and Ask Axiora — payment methods, defaults, reminder days, payroll day, categories, AI language and tone |
| **Module onboarding** | `/app/get-started` module checklists with next actions, dashboard continuation callout and guided empty states |
| **Launch safety** | Trial lock screen, manual plan request/approval, legal pages, SEO, security headers, health endpoint and env validation |
| **Audit** | Per-shop immutable activity trail for products, customers, suppliers, team, purchases, money, credit, attendance, payroll and sales |
| **Admin console** | Live MRR/ARR, 14-day sales chart, plan mix, health checks, tenant search, trials, status, plan and feature/limit overrides, newsroom, AI logs, platform audit |
| **SaaS** | Three plans, entitlements, trial lock, plan requests, admin activation, feature limits |
| **Onboarding** | Self-serve signup, trade selection, empty workspace, guided first product, owner membership |
| **PWA** | Installable manifest and service-worker app shell |

## Stack

- **Next.js 15** (App Router, Server Actions, Route Handlers), **React 19**, **TypeScript**
- **Tailwind CSS** with a white/soft-grey Apple-style design system, local Inter, Sinhala and Tamil fonts
- **Supabase**: Postgres 17, Auth, Row Level Security, RPC
- **DeepSeek** `deepseek-chat` for brief/chat/news impact, with a deterministic local fallback
- **Open-Meteo** hourly + 7-day forecast for the owner-selected district
- **Vercel**-ready, no separate backend

## Production deployment

See **[DEPLOY.md](DEPLOY.md)** for Supabase migrations, Auth redirect URLs, Vercel environment variables, domain setup, admin bootstrap, health verification and the manual plan-activation workflow.

## Quick start (local)

```bash
npm install
supabase start
supabase db reset
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

There are **no demo accounts and no sample shop data**. Create your own account; you get a 3-day trial and an empty workspace. The guided setup asks for your first real product before you ring a sale.

For production keys, follow **[SETUP.md](SETUP.md)**. That is the only manual step.

## Product shape

### Desktop
The left rail is the operating system: dashboard, sell, stock, purchases, customers, credit, invoices, team, AI, news, reports, settings and billing. The main canvas is data-dense but calm.

### Mobile
The bottom bar is the shop floor: **Home, Sell, Stock, Credit, Ask**. The till becomes a product grid with a sticky bill bar; payment opens as a bottom sheet. Everything is designed first at 390px.

### Verticals
The first screen uses the vocabulary of your trade — grocery, restaurant, pharmacy, bookshop, hardware, hotel, agriculture, produce, juice bar, boutique, electronics or salon. It does not insert any products.

## Architecture

```text
Browser / PWA
  ├─ Next.js server components + server actions
  ├─ Supabase Auth (cookie session, middleware refresh)
  └─ POST /api/sales ───────────────┐
                                    ▼
                          Supabase Postgres
                          └─ commit_sale(uuid, jsonb, …)
                             atomic, idempotent, RLS-checked
                                    │
              ┌─────────────────────┼─────────────────────┐
              ▼                     ▼                     ▼
        sales + items         stock ledger          credit ledger
                                    │
AI routes ──► snapshot RPC ──► DeepSeek / local rules ──► ai_briefs + ai_runs
Weather  ──► Open-Meteo (free or commercial key) ──► cached in-process
```

**Why this shape:** the hot path is one Postgres function, not an Edge Function per sale. It gives ACID stock and credit updates, one round trip, and an idempotency key that makes double taps safe. AI and webhooks are the only async/privileged work.

### Database guarantees
- Every business row carries `tenant_id`; RLS helper functions gate access.
- `commit_sale` recomputes totals server-side, checks store access, checks the customer credit limit and writes sale + items + payments + stock movements + credit charge in one transaction.
- `sales(tenant_id, idempotency_key)` is unique.
- Stock is an append-only `stock_movements` ledger; `stock_levels` is the fast read model.
- `ai_briefs` is unique per tenant/store/day; `ai_runs` enforces the 5/day limit and records cost.
- Views use `security_invoker` so they cannot leak across tenants.

## Plans and feature gates

| | Essential LKR 2,900 | Growth LKR 6,900 | Pro LKR 13,900 |
|---|---|---|---|
| POS, stock, credit, invoices | ✓ | ✓ | ✓ |
| Logins | 1 | 4 | 25 |
| Shops | 1 | 1 | 3 |
| Products | 100 | 1,000 | Unlimited |
| AI Daily Brief | 2/day | 20/day | 100/day |
| Ask Axiora | 2/day | 50/day | 500/day |
| News analysis | — | 10/day | 50/day |
| Suppliers / purchasing | ✓ | ✓ | ✓ |
| Team / shifts / leave | — | ✓ | ✓ |
| Manager + 2 cashier logins | — | ✓ | ✓ |

Gates are enforced on the server (`has_feature`, `has_store`, action checks) and reflected in the UI. Platform admins can override any entitlement per tenant.

## Key routes

| Route | Purpose |
|---|---|
| `/` | Marketing site and pricing |
| `/login`, `/signup`, `/forgot-password` | Auth |
| `/app` | Owner dashboard |
| `/app/sell` | POS |
| `/app/inventory`, `/app/inventory/[id]` | Catalog and stock |
| `/app/purchases`, `/app/purchases/[id]` | Purchase status, part-payments and payables |
| `/app/money`, `/app/money/expenses/[id]`, `/app/money/incomes/[id]` | Income, expenses, card mix and editable bill history |
| `/app/customers`, `/app/credit` | CRM and naya potha |
| `/app/invoices`, `/invoice/[id]` | Documents |
| `/app/employees`, `/app/employees/[id]` | Team records, shifts, leave and logins |
| `/app/employees/attendance`, `/app/employees/payroll` | Attendance corrections and payroll runs |
| `/app/insights` | Daily Brief, chat, weather |
| `/app/news` | English/Sinhala/Tamil news, popup reader and AI analysis |
| `/app/reports` | 30-day reports and CSV |
| `/app/settings`, `/app/billing` | Industry personalisation, location, logo, bill designer, tax, team and plan |
| `/app/audit` | Owner-only per-shop audit trail |
| `/admin`, `/admin/tenants`, `/admin/news`, `/admin/ai`, `/admin/audit` | Platform console, controls and audit |
| `/receipt/[id]` | 80mm receipt |
| `/api/sales` | Idempotent sale commit |
| `/api/ai/brief`, `/api/ai/chat`, `/api/ai/news` | AI routes |
| `/api/weather`, `/api/export` | Context and CSV |

## Security

- RLS enabled on all tenant tables.
- `is_member`, `is_owner`, `has_store`, `is_platform_admin` are `security definer` functions with pinned `search_path`.
- Service-role key is only used server-side and is not shipped to the browser.
- Auth middleware refreshes sessions; protected routes redirect to login.
- Mutations validate ownership and plan entitlements before writing.
- AI prompts are grounded in a SQL snapshot and explicitly forbidden from inventing numbers.
- AI writes are drafts/recommendations only; the owner confirms.

## Scripts

```bash
npm run dev        # local dev
npm run build      # production build
npm start          # production server
npm run typecheck  # strict TypeScript
npm run doctor     # environment/schema check
npm run admin:bootstrap  # one-time /admin access (set ADMIN_EMAIL + ADMIN_PASSWORD, then remove)
```

## Project structure

```text
src/
  app/
    app/                 # authenticated product
    admin/               # platform console
    api/                 # sales, AI, weather, export
    login, signup, ...   # auth and onboarding
  components/            # app shell, POS, brief, chat, UI
  lib/
    ai.ts                # DeepSeek + local fallback
    auth.ts              # tenant/store context and guards
    plans.ts             # package metadata
    supabase/            # server/browser clients
    templates.ts         # districts and trade category vocabulary
    industry.ts          # presets, modules and per-trade catalog settings
    weather.ts           # Open-Meteo + fallback
supabase/
  migrations/            # schema, RLS, RPCs, AI run log
  seed.sql               # global news only; no shop data
```

## Testing

The build is verified with:

- `npm run typecheck`
- `npm run build`
- Browser smoke flows for login, dashboard, AI brief, POS sale, all app routes, plan upgrade and the first-shop setup.

The database has been reset from migrations + seed and all routes render without runtime errors.

## Platform admin

`/admin` is the internal Axiora console. It is not a shop owner account. Create one real Supabase Auth user once with `npm run admin:bootstrap`, then delete `ADMIN_PASSWORD` from `.env.local`. Full steps are in [SETUP.md](SETUP.md#5-platform-admin-internal-only).

## Notes

- **Payments are recorded, not processed.** Cash, card, LankaQR and credit are ledger methods. A card/QR acquirer (for example PayHere) can be connected at the payment step; the sale/stock/credit transaction does not need to change.
- **Email** uses Supabase Auth. Add SMTP in Supabase for production confirmation/reset mail.
- **WhatsApp receipts** use `wa.me` deep links. A WhatsApp Cloud API sender can be added later without changing the receipt data model.
- **Weather** uses the free Open-Meteo endpoint; the paid customer endpoint is supported through `OPEN_METEO_API_KEY`.

Built for the shop that runs on a phone, a barcode scanner and a notebook — not a 40-page manual. No demo data. No technical setup. Just your shop.
