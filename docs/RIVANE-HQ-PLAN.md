# RIVANE HQ: audit, architecture, schema and roadmap

Date: 16 December 2026. Audited: `main` at `4ab94f3`. Nothing deployed, committed or activated.

## 1. Audit

### Exists and will be reused
| Part | Where | Notes |
|---|---|---|
| Static storefront | `*.html`, `jewels/`, `catalog.js` | Stays as is, including the protected hero |
| Content admin (products, blog, SEO, settings, image upload) | `admin.*`, `lib/admin.mjs` | Server-side validation, protected hero product ids |
| Vercel function + private Blob | `api/handler.js`, `vercel.json` | Region `bom1` |
| Customer accounts | `account.js` (Clerk) | Falls back to a hard-coded **test** publishable key |
| PostgreSQL schema draft | `database/schema.sql`, now `hq/migrations/001_base.sql` | Used by HQ from Phase 1 |
| Tests | `test/*.mjs` | 14 of 14 pass locally; `npm audit` reports 0 vulnerabilities |

### Missing
Database connection, orders, payments, inventory, CRM, finance, projects, media library, integrations, analytics, roles. Checkout is a demo. No product has a price.

Not audited: the `codex/*` branches, live deployment settings, performance, accessibility, visuals.

## 2. Architecture

```
Public storefront (unchanged, static)  <- reads content.json / data/site.js
                                          ^ written on "Publish"
RIVANE HQ (hq/, Next.js App Router, separate Vercel project)
  UI -> server actions / route handlers -> permission check -> validation
     -> PostgreSQL (single source of truth) + audit log
     -> private object storage (originals) / derived web images
     -> provider adapters: Razorpay, courier, email, Google, AI
```

- One modular app, one folder per module. No microservices.
- The existing admin keeps working until HQ replaces it. Data migrates from `content.json` once, by script.
- Publish writes the same content shape the storefront already reads, so the design does not change.
- Every integration without credentials shows "Not configured". No mock numbers.

### Choices (need owner approval)
| Need | Proposal | Reason |
|---|---|---|
| Database | Neon Postgres (Vercel Marketplace) | Fits existing schema, has branching for staging |
| Staff auth | Clerk, production instance | Already used; offers 2FA and sessions (check plan pricing) |
| Storage | Vercel Blob | Already used |
| Hosting | Vercel | Already configured |

## 3. Database schema

Base: `hq/migrations/001_base.sql` (money in paise). 002 is built; later migrations add:

| Migration | Tables / changes |
|---|---|
| 002 access | `roles`, `permissions`, `role_permissions`, `user_roles` (replaces the 6-value enum; 12 roles), `approvals`; `audit_logs` made insert-only |
| 003 products | `products` + department, type (ready/custom), care, warranty, certification, hallmark; `product_variants` + cost_paise, metal, purity, gemstone, weight_mg, dimensions, finish |
| 004 inventory | `stock_reservations`, `suppliers`, `purchase_orders`, `purchase_order_items`, `materials`, unique-piece flag |
| 005 orders | `orders` + channel, idempotency_key; `returns`, `refunds`, `invoices`, `webhook_events` (unique provider event id) |
| 006 CMS | `content_documents`, `content_versions`, `publish_jobs`, `redirects` |
| 007 media | `assets`, `asset_versions` (originals immutable), `asset_links`, `asset_tags`, checksum for duplicates |
| 008 custom/CRM | `enquiries`, `quotations`, `design_approvals`, `production_stages`, `tickets`, `messages`, `consents`, `segments` |
| 009 projects/finance | `projects`, `tasks`, `task_dependencies`, `task_comments`, `time_entries`, `expenses`, `supplier_payments` |
| 010 integrations | `integrations` (encrypted tokens), `sync_runs`, `ai_requests`, `notifications`, `settings_history` |

Rules: stock changes only through a transaction that locks the inventory row and writes `stock_movements`; totals are computed on the server; `on_hand >= reserved >= 0` enforced by the database.

## 4. Roadmap

| Phase | Delivers | Done when |
|---|---|---|
| 1 | `hq/` app, migrations 001-002, login, 2FA, roles, audit log | Each role is blocked server-side from what it may not do (tested) |
| 2 | Products, inventory, orders, Razorpay test mode, CMS publish | Concurrent buy of the last piece sells once; duplicate webhook is harmless |
| 3 | Media studio, projects, CRM, finance | Original file checksum unchanged after every operation |
| 4 | Google, AI, marketing, marketplaces | One provider at a time; AI changes need approval |
| 5 | Security, backup restore test, performance, accessibility | Audit report lists every unverified item |

Dashboard widgets arrive with the module that produces their data.

## 5. Dependencies

Packages: Phase 1 uses `next`, `react`, `react-dom`, `@clerk/nextjs`, `pg`, and `@electric-sql/pglite` for tests. Phase 2 adds `razorpay` and `@vercel/blob`.

Owner must provide: database, Clerk production instance, Razorpay test keys, business and GST details, prices and stock, email sender, courier account. Later: Google Cloud OAuth, AI API keys, Meta and marketplace seller accounts.
