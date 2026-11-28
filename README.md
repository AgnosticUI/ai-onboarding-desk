# AI Onboarding Desk

A generative Day-1 employee, contractor, vendor, and Ops policy onboarding workspace built on **Next.js 16 (App Router)**, **React 19**, **AgnosticUI A2UI v1.0 (`@agnosticui/a2ui-react`)**, and the **Vercel AI SDK**.

Rather than rendering static, one-size-fits-all forms, the desk streams governed declarative **A2UI v1.0** component trees over Server-Sent Events (`text/event-stream`), validates user input natively via **Form-Associated Custom Elements (`ElementInternals` / FACE)**, and commits validated records through **Next.js Server Actions** into a live server-rendered audit ledger.

---

## Architecture: W.I.R.E. Primitives & Next.js 16 PPR

The application enforces strict server/client boundaries across Next.js 16's four architectural primitives (**W**rite, **I**nteract, **R**ead, **E**xpose) with **Cache Components** and **Partial Prerendering (`cacheComponents: true`)** enabled:

| Primitive | Files | Responsibility |
| :--- | :--- | :--- |
| **W — Write** | `app/actions/onboarding.ts`<br>`app/actions/preferences.ts` | `"use server"` Server Actions that independently validate untrusted payloads (`validatePersonaSubmission`), persist records & immutable audit entries, update skin/theme cookies, and call `revalidatePath('/')` + `revalidatePath('/requests/[id]')`. |
| **I — Interact** | `components/client/AgentSurfaceIsland.tsx`<br>`components/client/RequestReviewPanel.tsx`<br>`components/client/WireInspectorDrawer.tsx`<br>`components/client/OverflowSettingsMenu.tsx` | Minimal `"use client"` leaf islands for `<AgA2uiSurface>`, incremental SSE stream ingestion, native `ElementInternals` FACE validation (`validate(true)` / `reportValidity()`), live A2UI JSON wire inspection, and runtime CSS custom-property skinning across 29 AgnosticUI themes. |
| **R — Read** | `app/layout.tsx`<br>`app/page.tsx`<br>`app/requests/[id]/page.tsx`<br>`components/server/RequestLedger.tsx`<br>`components/server/AppHeader.tsx` | Async React Server Components reading cookies, compiling initial A2UI v1.0 surfaces on the server, and streaming dynamic ledger/request views inside `<Suspense>` boundaries. |
| **E — Expose** | `app/api/agent/route.ts` | Streaming `POST` Route Handler emitting spec-compliant A2UI v1.0 JSONL frames (`createSurface` -> `updateComponents` -> `updateDataModel` -> `[DONE]`) over `text/event-stream` using either the built-in zero-config compiler or optional BYOK Vercel AI SDK `streamText`. |

---

## Web Components + Next.js 16 SSR Strategy

Integrating Lit-based Form-Associated Custom Elements (`@agnosticui/a2ui-react` & `agnosticui-core`) inside a Next.js 16 App Router application requires solving three subtle SSR/hydration constraints:

1. **Preventing `HTMLElement is not defined` during Node.js Prerendering:**
   `AgentSurfaceMount.tsx` and `RequestReviewMount.tsx` wrap the custom-element islands via `next/dynamic(..., { ssr: false, loading: ... })` so Lit class definitions execute exclusively in the browser while SSR emits matched-height skeleton fallbacks.
2. **Zero-FOUC / CLS Protection (`:not(:defined)`):**
   `app/globals.css` defines layout geometry rules on `a2ui-surface:not(:defined)` and `ag-*:not(:defined)` alongside critical `agnosticui-core` token stylesheets (`tokens.css` & `tokens-dark.css`) in `app/layout.tsx`.
3. **Closed-Loop FACE + Server Validation:**
   Client-side submission triggers `useA2uiSurface({ validateOnAction: true })` (`ElementInternals.reportValidity()`), while `submitOnboardingAction` re-validates every persona schema (`fte`, `contractor`, `vendor`, `ops-policy`) on the server before writing to `lib/store.ts`.

---

## Personas & Generative Surfaces

- **Full-Time Employee (FTE):** Workstation OS (`AgRadio`), benefits tier (`AgSelect`), GitHub/Slack provisioning toggles (`AgToggle`), security policy gate (`AgCheckbox`), and Week-1 schedule (`AgTimeline`).
- **External Contractor:** W-9 / EIN regex validation (`AgInput`), weekly hour cap slider (`AgSlider`), least-privilege scope (`AgSelect`), compliance notice (`AgAlert`), and Mutual NDA gate (`AgCheckbox`).
- **Enterprise Vendor / Partner:** API sandbox scope (`AgCombobox`), HTTPS webhook callback URL (`AgInput type="url"`), and SOC2 Type II attestation gate (`AgCheckbox`).
- **Hiring Manager / Ops Admin:** Cohort SLA window (`AgSlider`), dual-approval policy toggle (`AgToggle`), and `/requests/[id]` FACE-validated approval/rejection workflow (`ReactFieldset`, `ReactInput`, `ReactButton`).

---

## Getting Started

**Prerequisites:** Node.js v22+ and [pnpm v12](https://pnpm.io) (pinned via `packageManager` in `package.json`).

```bash
# Install dependencies
pnpm install

# Run unit & route/action integration tests (Vitest)
pnpm test

# Type-check, lint, and build production PPR bundle
pnpm typegen && pnpm lint && pnpm build

# Start development server
pnpm dev
```

Open `http://localhost:3000`. The desk works **zero-config** out of the box via the deterministic persona wire compiler, or you can open the header overflow menu (`⋮`) to switch between **29 AgnosticUI skins**, toggle **dark mode**, or supply an optional session-scoped **OpenAI API key (BYOK)** for live Vercel AI SDK streaming.

```
