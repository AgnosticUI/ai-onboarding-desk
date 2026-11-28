# PRD v2.0: AI Onboarding Desk (`@agnosticui/a2ui-react` Showcase)
**Stack:** Next.js 16 (App Router, RSC, Server Actions, Route Handlers, `cacheComponents`) · React 19 · TypeScript · `@agnosticui/a2ui-react` · Vercel AI SDK (`ai` v7, `@ai-sdk/google`, `@ai-sdk/groq`) · Playwright · `@rlevin/uirig`

---

## 1. Strategic Objectives & Public Showcase Goals
1. **Official `@agnosticui/a2ui-react` Reference Demo:** Serve as the React counterpart to the Lit-based `a2ui-support-center-demo.netlify.app` linked in the Protocol & Catalog Metadata header of `https://www.agnosticui.com/docs/a2ui`.
2. **Zero-Cost, Credit-Card-Free BYOK AI Experience:** Replace OpenAI with **Google Gemini (`@ai-sdk/google`)** and **Groq (`@ai-sdk/groq`)** so OSS contributors and visitors can test live LLM A2UI streaming using free-tier developer keys (`://google.com` and `://groq.com`), alongside a zero-config deterministic compiler.
3. **Convincing Prompt-Driven Adaptation (With or Without an API Key):** Fix the confusing prompt bar by auto-detecting persona intent (automatically switching the active persona tab), dynamically adapting form fields/defaults in built-in mode, providing one-click scenario chips, and adding a two-click **Fill Sample** helper.
4. **AgnosticUI Dogfooding & Motion Polish:** Strictly respect Next.js 16 SSR vs. `@lit/react` hydration boundaries while elevating UI polish, Dark Mode parity across all 29 skins, inline wire/telemetry inspection, and `prefers-reduced-motion`-safe choreography.
5. **Two-Tier CI/CD Guardrails:** Pair broad behavioral **Playwright** E2E sanity tests with fine-grained **`@rlevin/uirig`** Web Component audits (`tokens`, `contrast`, `dark-mode`, `cls`, `dom`, `states`, `stress`) inside GitHub Actions.

---

## 2. Critical Architectural Rule: SSR vs. `@lit/react` Hydration Boundary
AgnosticUI React wrappers (`agnosticui-core/*/react` and `@agnosticui/a2ui-react`) wrap Lit Web Components via `@lit/react`, which references browser globals (`HTMLElement`, `customElements`) at module evaluation time.

| Layer | Allowed Primitives | Forbidden Imports |
| :--- | :--- | :--- |
| **Server Components (`AppHeader.tsx`, `RequestLedger.tsx`, `app/page.tsx`, `app/requests/[id]/page.tsx`)** | Semantic HTML + AgnosticUI CSS custom properties (`var(--ag-*)`), `next/link`, `<Suspense>` | **NEVER** import from `agnosticui-core/*/react` or `@agnosticui/a2ui-react` directly. |
| **Client Mount Wrappers (`AgentSurfaceMount.tsx`, `RequestReviewMount.tsx`, `OverflowSettingsMount.tsx`)** | `next/dynamic(..., { ssr: false, loading: ... })` with matched-height `:not(:defined)` skeletons | Direct synchronous SSR rendering of custom elements. |
| **Client Islands (`AgentSurfaceIsland.tsx`, `RequestReviewPanel.tsx`, `OverflowSettingsMenu.tsx`, `WireInspectorDrawer.tsx`)** | `<AgA2uiSurface>`, `ReactButton`, `ReactIconButton`, `ReactInput`, `ReactToggle`, `ReactTag`, `ReactBadge`, `ReactAlert`, `ReactFieldset` | None (loaded exclusively via `ssr: false` mounts). |

---

## 3. Feature Specifications & User Experience Mapping

### Feature 3.1: Free-Tier Multi-Provider BYOK (`@ai-sdk/google` + `@ai-sdk/groq`) & Structured AI SDK Streaming
* **Dependencies:** Remove `@ai-sdk/openai`; install `@ai-sdk/google` and `@ai-sdk/groq`.
* **User Flow:**
  1. User opens `⋮` **Workspace Preferences** -> **Optional Free BYOK AI Key**.
  2. User selects provider: **Google Gemini (`gemini-2.5-flash`)** or **Groq (`llama-3.3-70b-versatile`)**, sees direct links to obtain free keys without a credit card (`://google.com` / `://groq.com`), pastes their key (`AIza...` or `gsk_...`), and clicks **Apply** (persisted strictly in `window.sessionStorage`).
  3. On stream submission, client sends `x-ai-provider` (`'google' | 'groq'`) and `x-ai-api-key` headers to `POST /api/agent` using an `AbortController` to cancel any in-flight stream if the user switches tabs rapidly.
* **Backend Pipeline (`app/api/agent/route.ts`):**
  * Inject persona-specific required `@path` field contracts into `getCatalogSystemPrompt(resolvedPersonaId)` so LLM-generated surfaces always align with `validatePersonaSubmission()`.
  * Use Vercel AI SDK `streamText` with `Output.object` (Zod schema enforcing `{ createSurface, updateComponents, updateDataModel }`) instead of fragile raw-text `\n` splitting.
  * Validate every component against `isAllowedCatalogComponent()` and enforce `AGNOSTIC_CATALOG_ID`.
  * Emit an explicit `ag:meta` SSE frame before `[DONE]` containing:
    * `actualSource`: `'byok-google' | 'byok-groq' | 'built-in' | 'byok-fallback'`
    * `resolvedPersonaId`: `OnboardingPersonaId`
    * `model`: string
    * `fallbackReason`: `'invalid_api_key' | 'rate_limited' | 'schema_guard' | null`
    * `latencyMs`: number
    * `tokenUsage`: `{ promptTokens: number; completionTokens: number } | null`
* **Critical Edge Case (No Silent Fallbacks):** If a BYOK key fails (`401`, `429`, network timeout, or schema violation), the route still falls back to `compilePersonaSurface()` so the UI never breaks, **AND** the client displays a clear non-blocking `AgAlert` banner + telemetry badge indicating fallback occurred and why.

### Feature 3.2: Intent-Aware Prompt Routing & Adaptive Built-In Compiler
* **User Flow:**
  1. Rename prompt bar header to **"Prompt-Driven Surface Adaptation (Auto-detects role & tailors fields)"**.
  2. Display **4 one-click scenario chips** below the input:
     * *"Linux Staff Engineer + GitHub/Slack"* (`fte`)
     * *"20h/wk Security Contractor (W-9)"* (`contractor`)
     * *"SOC2 Webhook Vendor Partner"* (`vendor`)
     * *"Strict 12h Dual-Approval Ops Policy"* (`ops-policy`)
  3. When the user submits any custom prompt (e.g., typing *"onboard a SOC2 webhook partner"* while on the `FTE` tab), `detectPersonaFromPrompt(prompt, currentPersona)` resolves the intended persona (`vendor`), returns `resolvedPersonaId: 'vendor'` in `ag:meta`, **automatically switches the active persona card** in `AgentSurfaceIsland.tsx`, and displays a status pill (*"Auto-switched to Enterprise Vendor based on prompt"*).
  4. **Real Structural & Pre-Populated Adaptation in Built-In Mode:** Upgrade `lib/surfaces/{fte,contractor,vendor,ops-policy}.ts` so keywords in `customPrompt` dynamically adjust `initialDataModel` defaults (e.g., `"Linux"`/`"Ubuntu"` -> `hardwareOs: 'linux-ubuntu'`; `"20h"`/`"20 hours"` -> `weeklyHours: 20`; `"12h"` -> `slaHours: 12`) and inject a contextual `AgAlert` callout into `updateComponents` so visitors see tangible A2UI wire & form changes even with zero API key.

### Feature 3.3: Two-Click Sample Autofill, Native Contractor `setCustomValidity()`, & Inline Wire Inspector
* **Fill Sample Data Button:** Add a **"Fill Sample"** `ReactButton` (`variant="secondary"`, `size="sm"`) next to **"Check FACE"** that dispatches a deterministic `updateDataModel` frame with valid persona data (`Ada Lovelace`, `Grace Hopper` + `12-3456789`, `Acme Telemetry Inc.`, etc.) so visitors can test FACE validation and Ledger submission in two clicks.
* **Native Contractor Tax ID Check:** In `AgentSurfaceIsland.tsx`, attach a custom `setCustomValidity()` check on `ag-input[name="taxId"]` validating `/^(\d{2}-\d{7}|\d{3}-\d{2}-\d{4})$/` prior to `validate(true)` so invalid EIN/SSN formats show native browser FACE tooltips immediately on the client.
* **Consolidated `WireInspectorDrawer.tsx`:** Remove the duplicate inline inspector from `OverflowSettingsMenu.tsx` and mount `WireInspectorDrawer.tsx` directly beneath `<AgA2uiSurface>` in `AgentSurfaceIsland.tsx` with 3 tabs: **Wire Messages**, **Live `@path` Data Model**, and **Telemetry & Governance** (`actualSource`, `model`, `latencyMs`, `tokenUsage`, `catalogId`).

### Feature 3.4: UI & Motion Polish + Dark Mode Parity
* **Header & Persona Telemetry:**
  * Add external doc link (`AgnosticUI A2UI Docs ↗` -> `https://www.agnosticui.com/docs/a2ui`) and active engine badge in `AppHeader.tsx`.
  * Render `PERSONA_METADATA[selectedPersona].keyComponents` (`AgRadio`, `AgSelect`, etc.) as `ReactTag` pills on the active persona header.
* **Dogfood AgnosticUI in `OverflowSettingsMenu.tsx` (via `OverflowSettingsMount.tsx` `ssr: false`):**
  * Replace raw HTML trigger/controls with `ReactIconButton`, `ReactButton`, `ReactToggle` (50% stream speed), and `ReactInput` (BYOK key).
* **Dark Mode Badge Fix & Seed Typo Fix:**
  * Replace hardcoded light-only Tailwind status badge colors (`bg-emerald-50 text-emerald-900`) in `RequestLedger.tsx` and `app/requests/[id]/page.tsx` with dark-mode-aware semantic token styles (`dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700`, etc.) so contrast passes WCAG AA across all 29 skins.
  * Fix `req_vnd_1003` `webhookUrl` typo in `lib/store.ts` (`'https://acmetelemetry.com'`).
* **Motion Choreography (`app/globals.css`):**
  * Add `surface-stream-enter` (`240ms cubic-bezier(0.22, 1, 0.36, 1)`) cross-fade/slide when a new surface streams in.
  * Add progressive control stagger when `50% Demo Stream Speed` is enabled.
  * Wrap all animations in `@media (prefers-reduced-motion: reduce)`.

### Feature 3.5: Two-Tier CI/CD (`Playwright` + `@rlevin/uirig` + GitHub Actions)
* **Dependencies (`devDependencies`):** `@playwright/test` (`^1.55.0`) and `@rlevin/uirig` (`^0.4.3`).
* **Playwright Broad Sanity E2E (`playwright.config.ts` + `e2e/sanity.spec.ts`):**
  1. Zero console/page errors & `<a2ui-surface>` / `ag-card` custom element upgrade on `/`.
  2. Persona tab switching + intent-aware prompt auto-switching (`FTE` -> `Contractor` via prompt).
  3. Empty submit blocked by FACE -> **Fill Sample** -> Submit -> Ledger wedge row appears on `/` -> Navigate to `/requests/[id]` -> Approve request -> Audit trail updates.
  4. `⋮` Settings Dark Mode + Skin selection (`Emerald Grove`) persists across full page reload via SSR cookies.
* **`@rlevin/uirig` Visual & Web Component Rig (`uirig.config.json`):**
  * Run `uirig check` against `http://127.0.0.1:3000` and `http://127.0.0` with `--auto-tokens --themes=light,dark --verbose` to enforce shadow-piercing token parity, WCAG 2.1 contrast, zero CLS budget breach, DOM/ARIA health, and +30% text stress resilience.
* **GitHub Actions Workflow (`.github/workflows/ci.yml`):**
  * Tier 1: `npx next typegen && npm run typecheck && npm run lint && npm test && npm run build`.
  * Tier 2: Start `npm run start`, run `npm run test:e2e` (Playwright), run `npm run test:ui` (`@rlevin/uirig`), and upload reports/artifacts on failure.

---

## 4. Target Directory & File Tree Changes

```text
├── .github/
│   └── workflows/
│       └── ci.yml                        # NEW: Tier 1 static/unit/build + Tier 2 Playwright & uirig CI
├── e2e/
│   └── sanity.spec.ts                    # NEW: Broad behavioral Playwright sanity journeys
├── playwright.config.ts                  # NEW: Playwright config targeting production `next start`
├── uirig.config.json                     # NEW: @rlevin/uirig config (--auto-tokens, light/dark themes)
├── app/
│   ├── api/agent/route.ts                # UPDATED: Gemini + Groq structured AI SDK, intent routing, ag:meta telemetry
│   ├── globals.css                       # UPDATED: :not(:defined) additions + surface/stream motion keyframes
│   └── requests/[id]/page.tsx            # UPDATED: Dark-mode-aware status pill contrast parity
├── components/
│   ├── server/
│   │   ├── AppHeader.tsx                 # UPDATED: Doc link to ://agnosticui.com + OverflowSettingsMount
│   │   └── RequestLedger.tsx             # UPDATED: Dark-mode-aware status pill contrast parity
│   └── client/
│       ├── AgentSurfaceIsland.tsx        # UPDATED: Auto-tab switch, scenario chips, Fill Sample, setCustomValidity, WireInspectorDrawer
│       ├── OverflowSettingsMount.tsx     # NEW: next/dynamic ssr:false wrapper for AgnosticUI settings menu
│       ├── OverflowSettingsMenu.tsx      # UPDATED: Native AgnosticUI React wrappers + Gemini/Groq BYOK switcher
│       └── WireInspectorDrawer.tsx       # UPDATED: Active 3-tab drawer (Wire, Data Model, Telemetry/Fallback)
└── lib/
    ├── catalog.ts                        # UPDATED: Persona-scoped @path schema enforcement in system prompt
    ├── compiler.ts                       # UPDATED: Intent detection + sample data generator per persona
    ├── sse-client.ts                     # UPDATED: Parse `ag:meta` telemetry frames alongside A2UI wire messages
    ├── store.ts                          # UPDATED: Fix seeded vendor webhookUrl typo
    ├── surfaces/{fte,contractor,vendor,ops-policy}.ts # UPDATED: Prompt-reactive defaults & contextual AgAlert injection
    └── validation.ts                     # UPDATED: `detectPersonaFromPrompt()` + scenario preset metadata
```

---

## 5. Micro-Task Implementation Plan

### Phase 1: Intent-Aware Prompt Routing & Adaptive Surface Compiler
- [x] **Task 1.1:** Add `detectPersonaFromPrompt()`, one-click `SCENARIO_PRESETS`, and `buildSampleDataModel()` per persona in `lib/validation.ts` + companion unit tests in `__tests__/validation.test.ts`.
- [x] **Task 1.2:** Upgrade `lib/surfaces/{fte,contractor,vendor,ops-policy}.ts` and `lib/compiler.ts` so `customPrompt` dynamically adapts initial `@path` data defaults and injects contextual `AgAlert` callouts in built-in mode + companion unit tests in `__tests__/compiler.test.ts`.
- [x] **Task 1.3:** Fix the malformed seeded `webhookUrl` in `lib/store.ts` (`req_vnd_1003`) and verify existing store unit tests pass.

### Phase 2: Free-Tier BYOK (`@ai-sdk/google` + `@ai-sdk/groq`) & Structured AI SDK Streaming
- [x] **Task 2.1:** Remove `@ai-sdk/openai` and install `@ai-sdk/google` + `@ai-sdk/groq` in `package.json`.
- [x] **Task 2.2:** Update `lib/catalog.ts` (`getCatalogSystemPrompt(personaId)`) to inject the resolved persona's exact required `@path` field keys and types + update `__tests__/catalog.test.ts`.
- [x] **Task 2.3:** Refactor `app/api/agent/route.ts` to support `x-ai-provider` (`google` | `groq`) + `x-ai-api-key`, structured Zod output streaming via Vercel AI SDK `streamText` + `Output.object`, intent-resolved persona routing, and explicit `ag:meta` telemetry/fallback frames + update `__tests__/agent-route.test.ts`.
- [x] **Task 2.4:** Update `lib/sse-client.ts` to extract `ag:meta` frames alongside A2UI wire messages + update `__tests__/sse-client.test.ts`.

### Phase 3: High-Impact Prompt UX, Sample Auto-Fill & Provider Telemetry UI
- [x] **Task 3.1:** Upgrade `components/client/OverflowSettingsMenu.tsx` to replace OpenAI key input with a **Provider Selector** (`Google Gemini · Free Tier` vs `Groq · Free Tier`) + API key input (`AIza...` / `gsk_...`), direct links to Google AI Studio and Groq Console, and active provider/fallback badge inside the Wire Inspector.
- [ ] **Task 3.2:** Upgrade `components/client/WireInspectorDrawer.tsx` with 3 tabs (**Wire Messages**, **Live `@path` Data Model**, **Telemetry & Governance** including fallback alerts) and mount it directly inside `AgentSurfaceIsland.tsx`.
### Phase 3: High-Impact Prompt UX, Sample Auto-Fill & Provider Telemetry UI
- [x] **Task 3.1:** Upgrade `components/client/OverflowSettingsMenu.tsx` to replace OpenAI key input with a **Provider Selector** (`Google Gemini · Free Tier` vs `Groq · Free Tier`) + API key input (`AIza...` / `gsk_...`), direct links to Google AI Studio and Groq Console, and active provider/fallback badge inside the Wire Inspector.
- [x] **Task 3.2:** Upgrade `components/client/AgentSurfaceIsland.tsx` to:
  - Render **4 one-click scenario preset chips** above the prompt input that auto-switch persona, fill the prompt, and stream immediately.
  - Sync `selectedPersona` when `ag:meta.resolvedPersonaId` auto-routes from prompt text.
  - Send `x-ai-provider` and `x-ai-api-key` headers from `sessionStorage`.
  - Add a **"Fill Valid Sample"** action button next to **"Check FACE"** that populates valid persona sample values into the live A2UI data model.
  - Display a compact **Stream Source Pill** (`Built-in Compiler · Instant` | `Google Gemini · Free Tier` | `Groq · Free Tier` | `Built-in Fallback · <reason>`) beneath the prompt bar.
- [x] **Task 3.3:** Update `components/client/WireInspectorDrawer.tsx` `streamSource` union type and run full verification gate (`pnpm test && pnpm typecheck && pnpm lint && pnpm build`).

### Phase 4: AgnosticUI Component Dogfooding, Dark Mode Parity, & Motion Polish
- [x] **Task 4.1:** Create `components/client/OverflowSettingsMount.tsx` (`next/dynamic` with `ssr: false`) and refactor `components/client/OverflowSettingsMenu.tsx` to use native AgnosticUI React wrappers (`ReactIconButton`, `ReactButton`, `ReactToggle`, `ReactInput`), provider switcher (`Google Gemini (Free)` | `Groq (Free)`) with free-key helper links, and remove the duplicate inline inspector.
- [x] **Task 4.2:** Update `components/server/AppHeader.tsx` (preserving pure RSC boundary with zero `@lit/react` imports) to include the `AgnosticUI A2UI Docs ↗` link, active engine indicator, and `OverflowSettingsMount`.
- [x] **Task 4.3:** Fix Dark Mode status pill contrast parity in `components/server/RequestLedger.tsx` and `app/requests/[id]/page.tsx`, and add `:not(:defined)` guards + reduced-motion-safe `surface-stream-enter` and throttled-stream control stagger animations in `app/globals.css`.

### Phase 5: Two-Tier CI/CD (`Playwright` + `@rlevin/uirig` + GitHub Actions)
- [x] **Task 5.1:** Install `@playwright/test` (`^1.55.0`) and `@rlevin/uirig` (`^0.4.3`), configure `playwright.config.ts`, and write broad behavioral sanity E2E journeys in `e2e/sanity.spec.ts` (hydration health, prompt auto-persona routing, sample autofill -> FACE -> Ledger -> approval flow, and dark mode/skin cookie persistence).
- [x] **Task 5.2:** Configure `uirig.config.json` and `package.json` scripts (`test:e2e`, `test:ui`, `test:ui:detail`) running `uirig check --auto-tokens --themes=light,dark --verbose` against `/` and `/requests/req_fte_1001`.
- [x] **Task 5.3:** Create `.github/workflows/ci.yml` running Tier 1 (`next typegen`, `typecheck`, `lint`, `test`, `build`) and Tier 2 (`test:e2e` + `test:ui`) with failure artifact uploads, and verify the entire suite locally.
