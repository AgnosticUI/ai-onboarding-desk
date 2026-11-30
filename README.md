# AI Onboarding Desk (`@agnosticui/a2ui-react` + Next.js 16)

An enterprise **Day-1 Generative Onboarding Desk** demonstrating how to stream, render, validate, and audit **A2UI v1.0** generative user interfaces inside **Next.js 16 (App Router, Cache Components, Partial Prerendering, Server Actions)** using **`@agnosticui/a2ui-react`**, **`agnosticui-core`**, and **Prisma 7 + PostgreSQL 18**.

---

## Core Capabilities

- **4-Step Vertical Guided Wizard (`AgentSurfaceIsland.tsx` + `lib/wizard-steps.ts`)**:
  - **Step 1 — Persona**: Choose one of 4 onboarding personas (`fte`, `contractor`, `vendor`, `ops-policy`), launch a one-click scenario preset, or tailor the surface via a custom AI prompt (`ReactTabs`).
  - **Step 2 — Identity**: Renders only identity and contact controls inside `<AgA2uiSurface>` with forward step validation (`validateWizardStep(2, ...)`).
  - **Step 3 — Provisioning**: Renders workstation, SLA, access scope, and integration controls while preserving Step 2 `@path` state.
  - **Step 4 — Review**: Displays a live `@path` data model summary, an obligatory compliance attestation gate, and a native ElementInternals FACE submit button that triggers `validate(true)` on `<AgA2uiSurface>` before invoking `submitOnboardingAction` and replacing the wizard with a confirmation card.
- **Header A2UI v1.0 Protocol Wire Inspector (`WireInspectorDialogMount.tsx` → `WireInspectorDialog.tsx`)**:
  - Accessible from any route via the top header **Wire Inspector** button (`ReactDialog` portaled to `document.body`), displaying live A2UI JSONL frames, the bound `@path` data model, and `ag:meta` telemetry without cluttering the main workspace.
- **Four Onboarding Personas with Distinct A2UI Surfaces**:
  1. **Full-Time Employee (`fte`)**: Legal name, work email, workstation OS, benefits tier, GitHub/Slack provisioning toggles, security policy attestation, and Day-1 timeline.
  2. **External Contractor (`contractor`)**: Contractor legal identity, LLC/entity, EIN/tax ID, weekly hours cap (`<= 40`), access scope, and mutual NDA acceptance.
  3. **Enterprise Vendor (`vendor`)**: Organization name, technical security contact, sandbox API scope, HTTPS webhook URL, and SOC 2 Type II attestation.
  4. **Ops Policy Rule (`ops-policy`)**: Policy owner email, target persona, SLA hours (`1–72`), dual-approval governance switch, and operational rule rationale.
- **SSE Streaming Endpoint (`/api/agent`) with Optional BYOK Google Gemini Support**:
  - Streams valid A2UI v1.0 JSONL frames (`createSurface` → `updateComponents` → `updateDataModel`) over Server-Sent Events (`text/event-stream`).
  - Runs **zero-config** out of the box via the deterministic built-in compiler, or accepts a user-supplied **Google Gemini** API key via the top-right `⋮` **Runtime Settings** dialog (`sessionStorage` only—never persisted to disk or database) with automatic schema-guarded fallback (`byok-fallback`).
- **Dual-Layer Validation (Client FACE + Server Action)**:
  - Client controls implement native **ElementInternals Form-Associated Custom Elements (FACE)** constraint validation inside `<AgA2uiSurface>`.
  - Server submissions execute a Next.js 16 **Server Action** (`submitOnboardingAction`) that re-validates every field on the server before persisting to PostgreSQL 18 via Prisma ORM (`lib/store.ts` → `lib/prisma.ts`).
- **Live PostgreSQL 18 Audit Ledger & Request Detail Workflow (`/requests/[id]`)**:
  - Server-rendered **Live Audit Ledger** (`RequestLedger.tsx`) streamed via `<Suspense>` from PostgreSQL (`OnboardingRequest` + `AuditLogEntry`) with instant `revalidatePath('/')` updates.
  - Dedicated detail route (`/requests/[id]`) with an immutable compliance audit trail and secondary approval/rejection Server Action (`reviewOnboardingAction`).
- **SSR-Safe Light/Dark Mode & Multi-Skin Theme System**:
  - Supports `light` / `dark` modes and **29 built-in AgnosticUI skins** persisted via HTTP cookies (`ag_theme`, `ag_skin`) so SSR HTML matches client hydration with zero flash.

---

## Architecture & Request Flow

### 1. Initial SSR + Partial Prerendering (`GET /`)

```mermaid
sequenceDiagram
    autonumber
    actor Browser
    participant Layout as app/layout.tsx (RSC)
    participant Page as app/page.tsx (RSC)
    participant Compiler as lib/compiler.ts
    participant Mount as AgentSurfaceMount.tsx (ssr: false)
    participant Ledger as RequestLedger.tsx (RSC + Suspense)
    participant Store as lib/store.ts + Prisma (PostgreSQL 18)

    Browser->>Layout: GET / (cookies: ag_theme, ag_skin)
    Layout-->>Browser: <html data-theme data-skin> + AppHeader (WireInspectorDialogMount)
    Page->>Compiler: compilePersonaSurface("fte")
    Compiler-->>Page: A2UI v1.0 initialMessages[]
    Page-->>Browser: Immediate Shell + AgentSurfaceMount + Suspense Fallback
    Page->>Ledger: Stream async <RequestLedger />
    Ledger->>Store: listOnboardingRequests()
    Store-->>Ledger: Seeded & submitted PostgreSQL records
    Ledger-->>Browser: Streamed Audit Ledger HTML
```

### 2. Runtime A2UI Streaming, 4-Step Wizard & Server Action Persistence

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Island as AgentSurfaceIsland.tsx (4-Step Wizard)
    participant Header as WireInspectorDialog.tsx (Header)
    participant AgentAPI as POST /api/agent (SSE)
    participant Surface as <AgA2uiSurface> (FACE)
    participant Action as submitOnboardingAction (Server Action)
    participant Store as lib/store.ts + Prisma (PostgreSQL 18)

    User->>Island: Step 1: Select Persona / Preset or Submit Prompt
    Island->>AgentAPI: POST { personaId, prompt } (+ optional x-ai-api-key)
    AgentAPI-->>Island: SSE: event: meta (ag:meta)
    AgentAPI-->>Island: SSE: createSurface -> updateComponents -> updateDataModel
    Island-->>Header: CustomEvent("ag:a2ui-wire-snapshot", { messages, liveDataModel, meta })
    User->>Island: Step 2 & Step 3: Fill Projected A2UI Controls + Next Step Gates
    Island->>Island: validateWizardStep(2 | 3) + buildStepProjectedMessages()
    User->>Surface: Step 4: Check Policy Attestation & Click Primary Submit
    Surface->>Surface: ElementInternals FACE validate(true)
    Surface->>Action: onAction -> submitOnboardingAction(personaId, dataModel)
    Action->>Action: validatePersonaSubmission() (Server Guard)
    Action->>Store: createOnboardingRequest() + AuditLogEntry
    Action->>Action: revalidatePath("/")
    Action-->>Island: { ok: true, requestId }
```
### 3. Vercel AI SDK `streamText()`, A2UI v1.0 Schema Governance & `@agnosticui/a2ui-react`

```mermaid
sequenceDiagram
    autonumber
    participant Route as app/api/agent/route.ts
    participant Google as @ai-sdk/google (Gemini)
    participant AISDK as Vercel AI SDK streamText()
    participant Catalog as lib/catalog.ts + catalog.json
    participant Island as AgentSurfaceIsland.tsx
    participant A2UI as @agnosticui/a2ui-react

    Route->>Google: createGoogleGenerativeAI({ apiKey })
    Route->>AISDK: streamText({ model, output: Output.object({ schema }) })
    loop Incremental Structured Output
        Google-->>AISDK: Partial model tokens
        AISDK-->>Route: Validated partial/final A2UI surface object
    end
    Route->>Catalog: Validate component IDs, enum allow-lists & @path bindings
    alt Valid A2UI v1.0 Surface
        Catalog-->>Route: Governed messages[] (source: "byok-google")
    else Schema Guard / Key / Rate-Limit Fallback
        Catalog-->>Route: Deterministic compiler surface (source: "byok-fallback")
    end
    Route-->>Island: SSE JSONL: createSurface -> updateComponents -> updateDataModel
    Island->>A2UI: ensureAgnosticUICatalog() + useA2uiSurface()
    loop Chunk-by-Chunk Progressive Hydration
        Island->>A2UI: processMessages(projectedChunk)
        A2UI-->>Island: <AgA2uiSurface> paints AgCard, AgInput, AgCombobox, AgSlider, AgCheckbox
    end
```

---

## W.I.R.E. Architecture Breakdown

| Layer | Next.js Primitive | Files | Responsibility |
| :--- | :--- | :--- | :--- |
| **W** — **Write** | **Server Actions** (`"use server"`) | `app/actions/onboarding.ts`, `lib/validation.ts`, `lib/store.ts`, `lib/prisma.ts`, `prisma/schema.prisma`, `prisma/seed.ts` | Validates form submissions and compliance review decisions on the server, mutates PostgreSQL 18 via Prisma 7, appends immutable audit log entries, and invalidates cached views via `revalidatePath()`. |
| **I** — **Interactive** | **Client-Hydrated Islands** (`"use client"` + `ssr: false`) | `components/client/AgentSurfaceMount.tsx`, `components/client/AgentSurfaceIsland.tsx`, `components/client/WireInspectorDialogMount.tsx`, `components/client/WireInspectorDialog.tsx`, `components/client/OverflowSettingsMount.tsx`, `components/client/OverflowSettingsMenu.tsx`, `components/client/ReviewDecisionMount.tsx`, `components/client/ReviewDecisionForm.tsx`, `lib/wizard-steps.ts`, `lib/sse-client.ts` | Hydrates `@agnosticui/a2ui-react` and `@lit/react` web components on the client, drives the 4-step guided wizard, enforces ElementInternals FACE validation, and inspects live A2UI wire frames. |
| **R** — **Read** | **React Server Components (RSCs)** | `app/layout.tsx`, `app/page.tsx`, `app/requests/[id]/page.tsx`, `components/server/AppHeader.tsx`, `components/server/RequestLedger.tsx`, `lib/compiler.ts`, `lib/surfaces/*.ts` | Reads theme/skin cookies on the server, compiles initial A2UI v1.0 surfaces, streams the PostgreSQL audit ledger via `<Suspense>`, and renders request detail pages with zero client waterfall. |
| **E** — **Expose (External)** | **Route Handlers** (`route.ts`) | `app/api/agent/route.ts`, `lib/catalog.ts` | Exposes external HTTP/SSE endpoints (`POST /api/agent`) for streaming A2UI v1.0 JSONL frames (`text/event-stream`), orchestrating BYOK Google Gemini structured generation, and enforcing schema governance. |

---

## Backend Lifecycle Across Environments

### 1. Local Development (Docker Postgres 18 + Local `.env`)

- **Database Runtime**: `docker compose up -d` runs `postgres:18-alpine` locally on `localhost:5432` (`ai_onboarding_desk`), matching Neon's Postgres 18 engine version.
- **Connection Config**: `.env` (copied from `.env.example`, gitignored) points both `DATABASE_URL` and `DIRECT_URL` to `postgresql://postgres:postgres@localhost:5432/ai_onboarding_desk?schema=public`.
- **Prisma 7 Singleton (`lib/prisma.ts`)**: Uses `@prisma/adapter-pg` with a lazy `Proxy` singleton so Next.js hot-reloads reuse one connection pool and `next build` succeeds even when `DATABASE_URL` is unset.

```bash
# All steps run in a single terminal tab (`-d --wait` starts Postgres in the background and waits until healthy)

# 1. Initialize local environment variables (points to Docker Postgres 18)
cp .env.example .env

# 2. Start PostgreSQL 18 container in detached mode and wait for pg_isready
docker compose up -d --wait

# 3. Install dependencies (`postinstall` runs `prisma generate`)
pnpm install

# 4. Create tables and seed baseline records (`Ada Lovelace`, `Grace Hopper`, `Acme Telemetry Inc.`)
npx prisma migrate dev
npx prisma db seed

# 5. Start Next.js dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

_(When you're finish working, use: `docker compose down` to stop the background container while preserving your ai_onboarding_desk_pgdata volume.)_

---

### 2. CI/CD & E2E Tests (`.github/workflows/ci.yml`)

GitHub Actions runs a two-tier pipeline on every push and pull request to `main`:

1. **Tier 1 (`tier1-static-and-unit` — No Database Needed)**:
   - Runs `pnpm install --frozen-lockfile` (`prisma.config.ts` falls back to a dummy URL during `prisma generate`), `pnpm typegen`, `pnpm lint`, `pnpm test` (Vitest mocks `@/lib/prisma`), and `pnpm build` (which compiles the Next.js production application bundle into the `.next` directory).
   - Uploads the compiled `.next` build directory (`include-hidden-files: true`, since dot-prefixed folders are ignored by default) as a GitHub Actions artifact so Tier 2 doesn't have to rebuild the app from scratch.
2. **Tier 2 (`tier2-browser-e2e-and-uirig` — Ephemeral Postgres 18 Container)**:
   - Spins up a clean `postgres:18-alpine` service container with `pg_isready` healthchecks and sets `DATABASE_URL` / `DIRECT_URL` to `localhost:5432`.
   - Runs `npx prisma migrate deploy && npx prisma db seed` to hydrate the ephemeral database, downloads the compiled `.next` production bundle from Tier 1, starts the production server (`pnpm start`), and executes `pnpm test:e2e` (Playwright) and `@rlevin/uirig` multi-theme audits.


```bash
# Local equivalents of Tier 1 & Tier 2 checks
pnpm test
pnpm typegen && pnpm lint && pnpm build
pnpm test:e2e
pnpm test:ui:ci
```

---

### 3. Vercel Deployment & Neon Postgres 18

- **Runtime Architecture**: Vercel builds from `main` (`pnpm install` → `prisma generate` → `next build`, with `outputFileTracingIncludes` bundling `@agnosticui/a2ui-lit/SKILL.md` into `/var/task`). Route Handlers (`/api/agent`) and Server Actions (`submitOnboardingAction`, `reviewOnboardingAction`) deploy as **Vercel Serverless Functions**, while RSCs stream records over TLS (`?sslmode=verify-full`). You can inspect the compiled function inventory and live invocations in the [Vercel Dashboard](https://vercel.com) under **Project → Deployments → Resources / Functions** and **Project → Logs**.
- **Neon Connection Mapping (Vercel Sensitive Environment Variables)**:
  - **`DATABASE_URL`** ← Neon's `DATABASE_URL_POOLED` (`-pooler` hostname, used by `@prisma/adapter-pg` in serverless functions).
  - **`DIRECT_URL`** ← Neon's `DATABASE_URL` (unpooled hostname, used by Prisma CLI migrations).
- **CI/CD vs. Vercel Separation**: `.github/workflows/ci.yml` gates PR merges into `main` using an ephemeral Docker Postgres 18 container—it never touches production Neon credentials. Vercel's GitHub integration auto-deploys `main` once merged.
- **Why the One-Time Terminal Migration & Seed Was Required**: Vercel's build step runs `prisma generate && next build`—it does **not** automatically push schema migrations or seed data into a brand-new Neon database. Running `prisma migrate deploy` and `prisma db seed` once from your local terminal against Neon's connection strings created the tables (`20261130041027_init`) and populated the 3 baseline audit records before the first live traffic hit Vercel:

```bash
# One-time (and future schema-change) production migration + idempotent seed against Neon
# Runs inside a subshell `( ... )` so env vars are set once and cleared automatically on exit
(
  export DIRECT_URL="<NEON_DIRECT_URL>?sslmode=verify-full"
  export DATABASE_URL="<NEON_POOLED_URL>?sslmode=verify-full"
  npx prisma migrate deploy && npx prisma db seed
)
```

#### Inspecting Deployed Vercel Functions (Zero Credentials)

- **Function Metrics & Usage**: Open and login to the [Vercel Dashboard](https://vercel.com/login) dashboard → **Project → Observability → Vercel Functions** to view per-route invocation counts, p75 execution duration, and error rates (`/`, `/requests/[id]`, `/api/agent`).
- **View Deployed Functions for a Specific Build**:
  1. Open your project in the [Vercel Dashboard](https://vercel.com/login) and go to **Deployments**.
  2. Click a specific deployment, then either expand **Deployment Summary** to inspect generated **Resources** (Serverless and Edge Functions) or click the **Resources** tab directly to list every function compiled for that build.
- **Live Execution Logs**: Open **Project → Logs** to stream real-time serverless invocations and database logs filtered by route.
