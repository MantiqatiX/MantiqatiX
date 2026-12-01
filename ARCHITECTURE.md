# MANTIQATIX ENTERPRISE R7 — ARCHITECTURE BLUEPRINT
**Unified Commercial Production Architecture Specification**
*Version: R7 (Production Edition) | Target Capacity: 100,000,000 Accounts | Primary Hub: Egypt & MENA*

---

## 1. Executive Architecture Overview

MantiqaTix Enterprise R7 is a high-availability, multi-tenant digital commerce and directory platform built with a **Stateless Dual-Engine Architecture**:
1. **Authoritative Server Engine (`server.ts`)**: Express + Node.js runtime running on Port 3000, enforcing server-side authorization (Default Deny), idempotent financial ledgers, Paymob HMAC-SHA512 verification, WhatsApp dispatch formatting, and secure local encrypted persistence (`.data/production-live-db.json`).
2. **Cloud PostgreSQL Engine (Supabase Project `moyhiluyhjsujhwlyweuu`)**: Hosted at `https://moyhiluyhjsujhwlyweuu.supabase.co` in `us-east-2`, providing relational database clustering, Row Level Security (RLS), real-time synchronization, and managed identity.
3. **Responsive Client Layer (React 19 + Tailwind CSS + Lucide Icons)**: 1360px viewport-locked desktop layout with proportional responsive mobile zooming, zero-pill design discipline, and strict visual preservation.
4. **Mobile Client (Android WebView Native Wrapper)**: Native Android wrapper under `android-webview-wrapper/` supporting deep links (`mantiqatix://`), offline caching, push notifications, and hardware-accelerated rendering.

```
+---------------------------------------------------------------------------------------+
|                                    CLIENT CLIENTS                                     |
|  [Web Desktop (1360px)]       [Mobile Web]       [Native Android WebView Wrapper]     |
+---------------------------------------------------------------------------------------+
                                           |
                                           v
+---------------------------------------------------------------------------------------+
|                                API GATEWAY & SERVER                                   |
|  - Server-Side Authorization (Default Deny, HMAC-SHA256 Sessions)                     |
|  - Idempotent Financial Engine (Double-Entry Ledger, Zero-Commission Defaults)        |
|  - Paymob Gateway Integration (HMAC-SHA512 Webhooks, Intent Management)               |
|  - Gemini AI Proxies (Server-Side @google/genai, No Secrets in Client)                |
|  - Audit Logging & Rate Limiting (Token Bucket per IP / Session)                      |
+---------------------------------------------------------------------------------------+
                       |                                           |
                       v                                           v
+------------------------------------+     +--------------------------------------------+
|  LOCAL AUTHORITATIVE RESILIENT DB  |     |  SUPABASE POSTGRESQL CLUSTER (us-east-2)   |
|  - Path: .data/production-live-db  |     |  - Project Ref: moyhiluyhjsujhwlyweuu      |
|  - Atomic Flush & Sanitization     |     |  - 11 Enterprise Relational Tables         |
|  - Zero Downtime Fallback          |     |  - Row Level Security (RLS) Enforced       |
+------------------------------------+     +--------------------------------------------+
```

---

## 2. Core Subsystems

### 2.1 Identity, Authentication & Role-Based Access Control (RBAC)
- **Roles:**
  - `super_admin`: Full platform control, commission override, audit inspection, and Supabase cloud synchronization.
  - `admin`: Operational management, merchant verification, dispute review.
  - `merchant` / `subscriber`: Store catalog control (up to 150 items), order tracking, marketing campaigns, wallet inspection.
  - `customer`: Profile, cart, order history, reviews.
  - `guest`: Read-only public catalog browsing.
- **Session Tokens:** HMAC-SHA256 authenticated session tokens with 24-hour expiration, stored in memory and local storage, validated on every protected API call.
- **Default Deny:** Every administrative and financial endpoint requires explicit token verification on the server.

### 2.2 Financial Subsystem & Flexible Commission Engine
- **Default Rule:** All newly registered businesses have strictly **0 EGP commission** and **0 EGP monthly subscription** (`All-Zero Default Policy`).
- **Customization Modes:**
  - Individual merchant pricing configuration via Super Admin Dashboard.
  - Bulk pricing update modal for mass-updating commission rates or subscriptions across selected sectors.
- **Ledger Model:** Double-entry ledger recording deposits, commission deductions, subscription debits, and ad spend grants (`wallets` and `wallet_transactions`).
- **Idempotency:** Transactions are bound to unique idempotency keys preventing double-billing.

### 2.3 Paymob Payment Gateway Integration
- **Flow:** Client requests intention -> Server computes authenticated payload -> Paymob Payment Intent created -> Customer completes checkout -> Paymob sends HMAC-SHA512 webhook -> Server verifies signature -> Atomic balance credit / order marked paid.
- **Zero Card Storage:** No PAN, CVV, or OTP data is ever accepted or stored by MantiqaTix.

### 2.4 Catalog & Geographic Search Engine
- **15 Primary Functional Sectors:** Retail, Food & Beverages, Health & Medical, Home & Construction, Automotive, Craft Services, Fashion, Electronics, Education, Real Estate, Transportation, Tourism, Legal & Financial, Agriculture, Industrial.
- **Geographic Hierarchy:** Governorate (محافظة) -> Markaz (مركز) -> Village/Neighborhood (قرية/حي) -> GPS coordinates with user consent fallback to nationwide browsing.
- **Capacity:** Designed to support up to 150 products/services per business with sub-millisecond local filtering.

---

## 3. Technology Stack Summary

| Layer | Technologies |
|---|---|
| **Frontend Framework** | React 19, TypeScript 7, Vite 8 |
| **Styling & Motion** | Tailwind CSS v4, Motion (Framer Motion v12) |
| **Icons & Maps** | Lucide React, Leaflet |
| **Charts & Observability** | Recharts v3 |
| **Backend Runtime** | Node.js v22, Express v4, TSX |
| **Primary Cloud Database** | PostgreSQL 16 (Supabase `moyhiluyhjsujhwlyweuu`) |
| **Database SDK** | `@supabase/supabase-js` v2.119 |
| **AI Integration** | `@google/genai` v2.4 (Server-side Gemini proxy) |
| **Mobile Runtime** | Android SDK 34, Java, Android WebView Wrapper |
| **Testing** | Node.js Native Test Runner (`node:test`), Playwright CLI |
