# Lean PRD: AI Onboarding Desk
**Stack:** Next.js 16 (App Router, RSC, Server Actions, Route Handlers) · React 19 · TypeScript · `@agnosticui/a2ui-react` · Vercel AI SDK

---

## 1. Product Vision & Strategic Goal
Turn Day-1 onboarding from a static, bureaucratic paperwork slog into a tailored, conversational generative UI experience—while serving as an architectural reference for integrating enterprise Web Components (`@agnosticui/a2ui-react` + `ElementInternals` FACE validation) inside a server-first Next.js App Router application.



### Dual Resume Objectives
1. **Next.js App Router Mastery (W.I.R.E. Architecture):**
   - **W**rite: Server Actions (`"use server"`) for validated mutations, cookie persistence, and cache invalidation (`updateTag` / `revalidatePath`).
   - **I**nteract: Minimal `"use client"` leaf islands for `<AgA2uiSurface>`, live SSE stream consumption, and native `ElementInternals` FACE validation.
   - **R**ead: Async React Server Components (`page.tsx`, `layout.tsx`, `/requests/[id]`) with `<Suspense>` streaming and server-only catalog governance.
   - **E**xpose: Route Handlers (`app/api/agent/route.ts`) streaming spec-compliant A2UI v1.0 wire messages via Vercel AI SDK.
2. **A2UI v1.0 & AgnosticUI Showcase:**
   - Demonstrate zero-FOUC Web Component SSR (`:not(:defined)` layout guards + critical `--ag-*` token injection).
   - Demonstrate multi-persona declarative UI generation across the 45-component `agnosticui-catalog.json`.
   - Tuck the 29 runtime skins inside an understated header overflow (`⋮`) menu to keep the workspace focused while proving live CSS custom property re-skinning.

---

## 2. Target Personas & Generative Flows

| Persona | Onboarding Scenario | Key A2UI Components & Validation Rules |
| :--- | :--- | :--- |
| **1. Full-Time Employee (FTE)** | Laptop/OS choice, payroll & benefits tier, team channel provisioning, security policy acknowledgment, Week-1 schedule. | `AgRadio`, `AgSelect`, `AgToggle`, `AgCheckbox`, `AgTimeline` · Required fields + work email format validation. |
| **2. External Contractor** | Tax entity / W-9 details, weekly hour cap, NDA acceptance, time-boxed least-privilege system access. | `AgInput` (custom regex pattern on tax/tenant ID), `AgSlider` (hour cap), `AgAlert`, `AgCheckbox` · Custom `setCustomValidity()` cross-field checks. |
| **3. Enterprise Vendor / Partner** | SOC2 / security compliance attestation, technical contact, API sandbox scope, webhook callback URL. | `AgCombobox`, `AgCheckbox` compliance gates, `AgInput` (`type="url"`), `AgCard` · Triggers sandbox credential issuance on submit. |
| **4. Hiring Manager / Ops Admin** | Review pending onboarding submissions, approve/reject requests, adjust persona onboarding policy rules. | Server-rendered queue + Server Action approval mutations (`updateTag` / `revalidatePath`) updating the live audit ledger. |

---

## 3. System Architecture & Directory Structure

```text
├── app/
│   ├── layout.tsx                        # RSC: Critical tokens.css, :not(:defined) FOUC guard, skin cookie read
│   ├── page.tsx                          # RSC: Persona selector shell, <Suspense> queue summary, catalog loader
│   ├── requests/
│   │   └── [id]/
│   │       └── page.tsx                  # RSC: Dynamic route (async params) for submitted request & audit trail
│   ├── api/
│   │   └── agent/
│   │       └── route.ts                  # Route Handler: Vercel AI SDK / built-in compiler -> A2UI v1.0 SSE
│   └── actions/
│       ├── onboarding.ts                 # Server Actions: Validate & submit onboarding surface, approve/reject
│       └── preferences.ts                # Server Action: Persist active skin/theme cookie
├── components/
│   ├── server/
│   │   ├── AppHeader.tsx                 # RSC: Brand chrome, catalog version badge, overflow menu slot
│   │   └── RequestLedger.tsx             # RSC: Async server component reading submitted onboarding records
│   └── client/
│       ├── AgentSurfaceIsland.tsx        # Client Island: <AgA2uiSurface> + SSE stream + FACE validation loop
│       ├── WireInspectorDrawer.tsx       # Client Island: Collapsible A2UI v1.0 JSON wire & catalog inspector
│       └── OverflowSettingsMenu.tsx      # Client Island: Understated ⋮ menu for 29 skins, dark mode & BYOK key
├── lib/
│   ├── catalog.ts                        # Server-only: React.cache() loader for agnosticui-catalog.json & SKILL.md
│   ├── compiler.ts                       # Deterministic persona A2UI v1.0 wire compiler (zero-config default)
│   ├── store.ts                          # Server-only: Typed in-memory/file-backed store for requests & audit log
│   └── validation.ts                     # Shared schema validation (server-side guard matching FACE rules)
└── __tests__/                            # Co-developed unit & integration specs for every logic increment
```

---

## 4. Key Acceptance Criteria
- **Zero Hydration Mismatches:** Clean browser console on initial SSR load around all `ag-*` custom elements.
- **Zero-FOUC / CLS < 0.05:** `:not(:defined)` placeholder geometry prevents layout shift before `customElements.define()`.
- **Zero-Config Demo + Optional BYOK:** Works out of the box on Vercel via the deterministic persona compiler, with optional BYOK LLM streaming via Vercel AI SDK.
- **Closed-Loop Mutation:** Prompt/Persona -> SSE A2UI v1.0 stream -> `<AgA2uiSurface>` render -> `runSurfaceValidation()` (FACE) -> `"use server"` Server Action -> `revalidatePath` / `updateTag` -> updated RSC ledger.

---

## 5. Micro-Task Implementation Plan

### Phase 1: Foundation & SSR Shell
- [ ] **Task 1.1:** Initialize the project via `npx create-next-app@latest` (App Router, TypeScript, ESLint, Tailwind CSS, Turbopack), then audit the generated `package.json`, `next.config.ts`, and `tsconfig.json` via a consolidated read-only CLI block.
- [ ] **Task 1.2:** Install runtime and test dependencies via CLI (`npm install @agnosticui/a2ui-react agnosticui-core ai` + chosen AI SDK provider and test runner—never hand-write version numbers in `package.json`), then generate and upload `a2ui-context.md`.
- [ ] **Task 1.3:** Build `lib/catalog.ts` (server-only `React.cache()` loader for `agnosticui-catalog.json` & `SKILL.md`) + companion unit spec.
- [ ] **Task 1.4:** Build `app/layout.tsx` with `agnosticui-core` token stylesheets, `:not(:defined)` zero-FOUC CSS rules, and server-side theme/skin cookie read.
- [ ] **Task 1.5:** Build `components/server/AppHeader.tsx` (RSC) and `components/client/OverflowSettingsMenu.tsx` (understated `⋮` menu for 29 skins + dark mode + `app/actions/preferences.ts` cookie Server Action).


### Phase 1: Foundation & SSR Shell
- [ ] **Task 1.1:** Audit existing repo (`package.json`, `next.config.ts`, `tsconfig.json`, test runner) and verify installed versions.
- [ ] **Task 1.2:** Install and configure `@agnosticui/a2ui-react`, `agnosticui-core`, and Vercel AI SDK (`ai`, `@ai-sdk/openai` or `@ai-sdk/google`).
- [ ] **Task 1.3:** Build `lib/catalog.ts` (server-only `React.cache()` loader for `agnosticui-catalog.json` & `SKILL.md`) + companion unit spec.
- [ ] **Task 1.4:** Build `app/layout.tsx` with `agnosticui-core` token stylesheets, `:not(:defined)` zero-FOUC CSS rules, and server-side theme/skin cookie read.
- [ ] **Task 1.5:** Build `components/server/AppHeader.tsx` (RSC) and `components/client/OverflowSettingsMenu.tsx` (understated `⋮` menu for 29 skins + dark mode + `app/actions/preferences.ts` cookie Server Action).

### Phase 2: A2UI Wire Compiler & Streaming Route Handler
- [ ] **Task 2.1:** Define typed domain models and server-side validation rules in `lib/validation.ts` + companion unit spec.
- [ ] **Task 2.2:** Build `lib/compiler.ts` (deterministic A2UI v1.0 wire generator for all 4 personas, enforcing UAX #31 IDs and `@path` bindings) + companion unit spec.
- [ ] **Task 2.3:** Build `app/api/agent/route.ts` Route Handler streaming A2UI v1.0 wire messages over SSE (supporting both built-in compiler and optional BYOK Vercel AI SDK `streamText`) + route test spec.

### Phase 3: Client Generative Island & FACE Validation Loop
- [ ] **Task 3.1:** Build `components/client/AgentSurfaceIsland.tsx` wrapping `<AgA2uiSurface>`, `useA2uiSurface`, SSE stream ingestion, and `runSurfaceValidation()` FACE gate.
- [ ] **Task 3.2:** Build `components/client/WireInspectorDrawer.tsx` so users/interviewers can inspect live A2UI v1.0 JSON frames and data-model bindings on demand.

### Phase 4: Server Actions, Dynamic Routes & Manager Approval Flow
- [ ] **Task 4.1:** Build `lib/store.ts` (typed request & audit trail store) + companion unit spec.
- [ ] **Task 4.2:** Build `app/actions/onboarding.ts` (`submitOnboardingAction` and `reviewOnboardingAction` with server-side validation, auth/role guard, and `revalidatePath`) + action test spec.
- [ ] **Task 4.3:** Build `components/server/RequestLedger.tsx` (RSC) and wire `app/page.tsx` with `<Suspense>` boundaries and persona launchpad.
- [ ] **Task 4.4:** Build `app/requests/[id]/page.tsx` (dynamic route with `async` `params`) displaying full request details, audit history, and Manager/Ops approval controls.

### Phase 5: Verification & Portfolio Polish
- [ ] **Task 5.1:** Verify `next typegen`, `npm run lint`, full test suite, and `next build` with zero warnings or hydration errors.
- [ ] **Task 5.2:** Write architectural `README.md` explaining W.I.R.E. boundaries, RSC vs. Web Component hydration strategy, and A2UI v1.0 flow.