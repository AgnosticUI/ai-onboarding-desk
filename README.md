# AI Onboarding Desk (`@agnosticui/a2ui-react` + Next.js 16)

An enterprise **Day-1 Generative Onboarding Desk** demonstrating how to stream, render, validate, and audit **A2UI v1.0** generative user interfaces inside **Next.js 16 (App Router, Cache Components, Partial Prerendering, Server Actions)** using **`@agnosticui/a2ui-react`** and **`agnosticui-core`**.

---

## Core Capabilities

- **4-Step Vertical Guided Wizard (`AgentSurfaceIsland.tsx` + `lib/wizard-steps.ts`)**:
  - **Step 1 — Persona & Prompt Setup**: Choose one of 4 onboarding personas (`fte`, `contractor`, `vendor`, `ops-policy`), launch a one-click scenario preset, or tailor the surface via a custom AI prompt (`ReactTabs`).
  - **Step 2 — Identity & Contact**: Renders only identity and contact controls inside `<AgA2uiSurface>` with forward step validation (`validateWizardStep(2, ...)`).
  - **Step 3 — Provisioning & Scope**: Renders workstation, SLA, access scope, and integration controls while preserving Step 2 `@path` state.
  - **Step 4 — Compliance & Final Review**: Displays a live `@path` data model summary, an obligatory compliance attestation gate, and a bottom-right footer submit button that triggers `validate(true)` on `<AgA2uiSurface>` before invoking `submitOnboardingAction`.
- **Header A2UI v1.0 Protocol Wire Inspector (`WireInspectorDialogMount.tsx` → `WireInspectorDialog.tsx`)**:
  - Accessible from any route via the top header **Wire Inspector** button (`ReactDialog`), displaying live A2UI JSONL frames, the bound `@path` data model, and `ag:meta` telemetry without cluttering the main workspace.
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
  - Server submissions execute a Next.js 16 **Server Action** (`submitOnboardingAction`) that re-validates every field on the server before writing to the server-side store (`lib/store.ts`).
- **Live Server Audit Ledger & Request Detail Workflow (`/requests/[id]`)**:
  - Server-rendered **Live Audit Ledger** (`RequestLedger.tsx`) streamed via `<Suspense>` from `lib/store.ts` with instant `revalidatePath('/')` updates.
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
    participant Store as lib/store.ts (Server Store)

    Browser->>Layout: GET / (cookies: ag_theme, ag_skin)
    Layout-->>Browser: <html data-theme data-skin> + AppHeader (WireInspectorDialogMount)
    Page->>Compiler: compilePersonaSurface("fte")
    Compiler-->>Page: A2UI v1.0 initialMessages[]
    Page-->>Browser: Immediate Shell + AgentSurfaceMount + Suspense Fallback
    Page->>Ledger: Stream async <RequestLedger />
    Ledger->>Store: listOnboardingRequests()
    Store-->>Ledger: Seeded & submitted records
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
    participant Store as lib/store.ts (Server Store)

    User->>Island: Step 1: Select Persona / Preset or Submit Prompt
    Island->>AgentAPI: POST { personaId, prompt } (+ optional x-ai-api-key)
    AgentAPI-->>Island: SSE: event: meta (ag:meta)
    AgentAPI-->>Island: SSE: createSurface -> updateComponents -> updateDataModel
    Island-->>Header: CustomEvent("ag:a2ui-wire-snapshot", { messages, liveDataModel, meta })
    User->>Island: Step 2 & Step 3: Fill Projected A2UI Controls + Next Step Gates
    Island->>Island: validateWizardStep(2 | 3) + buildStepProjectedMessages()
    User->>Island: Step 4: Check Policy Attestation & Click Bottom-Right Submit
    Island->>Surface: ElementInternals FACE validate(true)
    Island->>Action: submitOnboardingAction(personaId, dataModel)
    Action->>Action: validatePersonaSubmission() (Server Guard)
    Action->>Store: createOnboardingRequest() + audit trail entry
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

| Layer | Files | Responsibility |
| :--- | :--- | :--- |
| **W** — Wire & Schema Governance | `lib/compiler.ts`, `lib/surfaces/*.ts`, `lib/wizard-steps.ts`, `lib/sse-client.ts`, `app/api/agent/route.ts` | Compiles persona surfaces, partitions components across wizard Steps 2–4, validates BYOK LLM frames against the A2UI v1.0 catalog, and streams SSE JSONL frames. |
| **I** — Isolated Client Islands | `components/client/AgentSurfaceMount.tsx`, `components/client/AgentSurfaceIsland.tsx`, `components/client/WireInspectorDialogMount.tsx`, `components/client/WireInspectorDialog.tsx`, `components/client/OverflowSettingsMount.tsx`, `components/client/OverflowSettingsMenu.tsx` | Isolates `@lit/react` and `@agnosticui/a2ui-react` web components behind `next/dynamic(..., { ssr: false })` boundaries so server components never touch browser `HTMLElement` globals. |
| **R** — Resilient Server Components | `app/layout.tsx`, `app/page.tsx`, `app/requests/[id]/page.tsx`, `components/server/AppHeader.tsx`, `components/server/RequestLedger.tsx` | Reads theme/skin cookies on the server, compiles initial A2UI payloads, streams the server audit ledger via `<Suspense>`, and renders request detail views. |
| **E** — End-to-End Mutations & Persistence | `app/actions/onboarding.ts`, `lib/validation.ts`, `lib/store.ts`, `components/client/ReviewDecisionMount.tsx`, `components/client/ReviewDecisionForm.tsx` | Enforces step-level and full-payload validation, executes Server Actions for submission and compliance review, records immutable audit events in `lib/store.ts`, and revalidates cached views. |

---

## Quickstart

```bash
# 1. Install dependencies
pnpm install

# 2. Run unit & integration tests (Vitest)
pnpm test

# 3. Generate Next.js route types, lint, and build production bundle
pnpm typegen && pnpm lint && pnpm build

# 4. Run Playwright end-to-end tests
pnpm test:e2e

# 5. Run @rlevin/uirig multi-theme contrast, dark-mode, and DOM audits
pnpm test:ui:ci
```

Start the local development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).
