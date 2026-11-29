# AI Onboarding Desk

A generative Day-1 employee, contractor, vendor, and Ops policy onboarding workspace built on **Next.js 16 (App Router)**, **React 19**, **AgnosticUI A2UI v1.0 (`@agnosticui/a2ui-react`)**, and the **Vercel AI SDK (`@ai-sdk/google`)**.

Rather than rendering static, one-size-fits-all forms, the desk streams governed declarative **A2UI v1.0** component trees over Server-Sent Events (`text/event-stream`), validates user input natively via **Form-Associated Custom Elements (`ElementInternals` / FACE)**, and commits validated records through **Next.js Server Actions** into a live server-rendered audit ledger.

---

## Architecture: W.I.R.E. Primitives & Next.js 16 PPR

### End-to-End Generative A2UI Flow

#### 1. Zero-Config Deterministic & BYOK Gemini Streaming (`POST /api/agent`)
```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as AgentSurfaceIsland<br/>(Client Leaf)
    participant API as POST /api/agent<br/>(Route Handler)
    participant SDK as Vercel AI SDK<br/>(@ai-sdk/google)
    participant Guard as A2UI Catalog &<br/>Compiler Guard
    participant Surface as <AgA2uiSurface><br/>(Lit + FACE)

    User->>UI: Click Scenario Preset or submit prompt
    UI->>API: POST /api/agent { personaId, prompt } (+ optional x-ai-api-key)
    API->>API: detectPersonaFromPrompt()

    alt No BYOK key (Zero-Config Mode)
        API->>Guard: compilePersonaSurface(resolvedPersonaId, prompt)
    else Google Gemini BYOK Key Present
        API->>SDK: streamText() + Output.object(A2UI_SURFACE_OUTPUT_SCHEMA)
        SDK-->>API: Structured JSON surface
        API->>Guard: sanitizeStructuredSurface() (UAX #31 IDs + Catalog Whitelist)
        opt Invalid schema, rate limit, or bad key
            Guard->>Guard: Fallback to compilePersonaSurface() + fallbackReason
        end
    end

    API-->>UI: SSE: createSurface -> updateComponents -> updateDataModel -> ag:meta -> [DONE]
    UI->>Surface: processMessages() (incremental Lit render)
    Surface-->>User: Interactive AgnosticUI v2.0 surface rendered
```

#### 2. Closed-Loop FACE Validation & Server Action Persistence
```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Surface as <AgA2uiSurface><br/>(ElementInternals)
    participant UI as AgentSurfaceIsland
    participant Action as submitOnboardingAction<br/>("use server")
    participant Store as lib/store.ts &<br/>RequestLedger (RSC)

    User->>Surface: Complete fields & click Submit
    Surface->>Surface: validate(true) -> ElementInternals.reportValidity()
    Surface->>UI: onAction(getDataModel())
    UI->>Action: submitOnboardingAction(personaId, dataModel)
    Action->>Action: validatePersonaSubmission() (independent server check)
    Action->>Store: Append record + immutable audit trail & revalidatePath('/')
    Action-->>UI: { ok: true, requestId }
    UI-->>User: Render "Open Audit Record ->" link & updated RSC ledger
```

The application enforces strict server/client boundaries across Next.js 16's four architectural primitives (**W**rite, **I**nteract, **R**ead, **E**xpose) with **Cache Components** and **Partial Prerendering (`cacheComponents: true`)** enabled:

| Primitive | Files | Responsibility |
| :--- | :--- | :--- |
| **W — Write** | `app/actions/onboarding.ts`<br>`app/actions/preferences.ts` | `"use server"` Server Actions that independently validate untrusted payloads (`validatePersonaSubmission`), persist records & immutable audit entries, update skin/theme cookies, and call `revalidatePath('/')` + `revalidatePath('/requests/[id]')`. |
| **I — Interact** | `components/client/AgentSurfaceIsland.tsx`<br>`components/client/RequestReviewPanel.tsx`<br>`components/client/WireInspectorDrawer.tsx`<br>`components/client/OverflowSettingsMenu.tsx`<br>`components/client/ThemeHtmlSync.tsx` | Minimal `"use client"` leaf islands loaded via `next/dynamic(..., { ssr: false })` mounts (`AgentSurfaceMount`, `RequestReviewMount`, `OverflowSettingsMount`) for `<AgA2uiSurface>`, incremental SSE stream ingestion, native `ElementInternals` FACE validation, live A2UI wire/telemetry inspection, and `<html>`-level theme & skin synchronization across 29 AgnosticUI themes. |
| **R — Read** | `app/layout.tsx`<br>`app/page.tsx`<br>`app/requests/[id]/page.tsx`<br>`components/server/RequestLedger.tsx`<br>`components/server/AppHeader.tsx` | Async React Server Components reading cookies, compiling initial A2UI v1.0 surfaces on the server, and streaming dynamic ledger/request views inside `<Suspense>` boundaries. |
| **E — Expose** | `app/api/agent/route.ts` | Streaming `POST` Route Handler emitting spec-compliant A2UI v1.0 JSONL frames (`createSurface` -> `updateComponents` -> `updateDataModel` -> `ag:meta` -> `[DONE]`) over `text/event-stream` using either the intent-aware deterministic compiler or optional free-tier BYOK Vercel AI SDK `streamText` + `Output.object` (`gemini-3.8-flash`). |

---

## Web Components + Next.js 16 SSR Strategy

Integrating Lit-based Form-Associated Custom Elements (`@agnosticui/a2ui-react` & `agnosticui-core`) inside a Next.js 16 App Router application solves three core SSR/hydration constraints:

1. **Preventing `HTMLElement is not defined` during Node.js Prerendering:**
   `AgentSurfaceMount.tsx`, `RequestReviewMount.tsx`, and `OverflowSettingsMount.tsx` wrap the custom-element islands via `next/dynamic(..., { ssr: false, loading: ... })` so Lit class definitions execute exclusively in the browser while SSR emits matched-height skeleton fallbacks.
2. **Zero-FOUC / Zero-CLS Protection (`:not(:defined)` & `<html>` Token Scoping):**
   `app/globals.css` defines layout geometry rules on `a2ui-surface:not(:defined)` and `ag-*:not(:defined)` alongside `agnosticui-core` token stylesheets (`tokens.css` & `tokens-dark.css`) in `app/layout.tsx`, with `data-theme="dark"` and `data-skin` scoped cleanly on `<html>`.
3. **Closed-Loop FACE + Server Validation:**
   Client-side submission triggers `useA2uiSurface({ validateOnAction: true })` (`ElementInternals.reportValidity()`), while `submitOnboardingAction` re-validates every persona schema (`fte`, `contractor`, `vendor`, `ops-policy`) on the server before writing to `lib/store.ts`.

---

## Personas & Generative Surfaces

- **Full-Time Employee (FTE):** Workstation OS (`AgSelectionButtonGroup`), benefits tier (`AgCombobox`), GitHub/Slack provisioning toggles (`AgToggle`), security policy gate (`AgCheckbox`), and Week-1 schedule (`AgTimeline`).
- **External Contractor:** W-9 / EIN regex validation (`AgInput`), weekly hour cap slider (`AgSlider`), least-privilege scope (`AgCombobox`), compliance notice (`AgAlert`), and Mutual NDA gate (`AgCheckbox`).
- **Enterprise Vendor / Partner:** API sandbox scope (`AgCombobox`), HTTPS webhook callback URL (`AgInput type="url"`), and SOC2 Type II attestation gate (`AgCheckbox`).
- **Hiring Manager / Ops Admin:** Cohort SLA window (`AgSlider`), dual-approval policy toggle (`AgToggle`), and `/requests/[id]` FACE-validated approval/rejection workflow (`ReactFieldset`, `ReactInput`, `ReactButton`).

---

## Getting Started & Verification

**Prerequisites:** Node.js v22+ and [pnpm v12](https://pnpm.io) (pinned via `packageManager` in `package.json`).

```bash
# Install dependencies
pnpm install

# Tier 1: Typegen, TypeScript, ESLint, Vitest unit/integration tests, and production PPR build
pnpm typegen && pnpm lint && pnpm test && pnpm build

# Tier 2: Playwright behavioral E2E tests
pnpm test:e2e

# Tier 2: @rlevin/uirig multi-theme contrast, dark-mode, and DOM audits (requires server on :3000)
pnpm test:ui && pnpm test:ui:detail

# Start local development server
pnpm dev
```

Open `http://localhost:3000`. The desk works **zero-config** out of the box via the intent-aware deterministic wire compiler (including 4 one-click scenario preset chips and a **Fill Valid Sample** helper), or you can open the header overflow menu (`⋮`) to switch between **29 AgnosticUI skins**, toggle **dark mode**, throttle stream speed to **50%**, or supply an optional session-scoped free-tier **Google Gemini** (`AIza...`) API key for live Vercel AI SDK structured streaming.
