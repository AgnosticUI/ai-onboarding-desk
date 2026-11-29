# Next Session Prompt — AI Onboarding Desk (Fix BYOK `schema_guard` Fallback & Release Prep)

Follow `docs/SESSION_RULES.md` and `docs/PRD_2.0.md` strictly:
- Execute **one micro-task increment at a time** using strict baby-step TDD (`TEST -> RED -> IMPL -> GREEN`).
- Output **complete file blocks only** (no partial diffs or `// ...` placeholders).
- Maintain explicit **W.I.R.E. architectural justification** and strictly enforce the **SSR vs. `@lit/react` hydration boundary** (never import `agnosticui-core/*/react` or `@agnosticui/a2ui-react` inside React Server Components; confine all Lit/React wrappers behind `next/dynamic(..., { ssr: false })` client mounts).
- Derive `catalogId` exclusively from `@agnosticui/a2ui-lit/catalog.json`.
- Redirect all CLI verification output to `~/Downloads/context.txt` using compact single-line commands.
- Commit cleanly after every verified micro-task.

---

## Verified Baseline & Recent Session Changes
- **Repository:** `ai-onboarding-desk` (official `@agnosticui/a2ui-react` reference demo for `https://agnosticui.com`).
- **Stack:** Next.js `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, `@agnosticui/a2ui-react` `^2.0.0-alpha.6`, `agnosticui-core` `^2.0.0-alpha.33`, Vercel AI SDK `ai` `^7.0.183` (`@ai-sdk/google` `^4.0.128` + `@ai-sdk/groq` `^4.0.88`), Vitest `^3.2.7`, Playwright `^1.65.1`, `@rlevin/uirig` `^0.4.3`.
- **Recent UX Improvements Completed & Verified:**
  - Added one-click **Clear** BYOK button (`handleClearByok`) and clear action-oriented helper copy in `components/client/OverflowSettingsMenu.tsx`.
  - Added native AgnosticUI `<ReactBadge>` (`agnosticui-core/badge/react`, `ReactBadgeProps["variant"]`) to the `Tailor Generative Surface` `<form>` header in `components/client/AgentSurfaceIsland.tsx`, synchronized live via `BYOK_CHANGED_EVENT` (`ag:byok-config-changed`).
  - Added diagnostic `console.error('[agent/route] BYOK stream error:', ...)` and `console.warn('[agent/route] BYOK output failed sanitizeStructuredSurface:', ...)` logging in `app/api/agent/route.ts`.
  - **Verification Status:** `pnpm typegen && pnpm lint && pnpm test && pnpm build` (`34/34` Vitest), `pnpm test:e2e` (`4/4` Playwright), and `pnpm test:ui && pnpm test:ui:detail` (`0 PASS` across `contrast`, `dark-mode`, `dom`, `cls`, `runtime`, `stress` in light/dark themes) all passing.

---

## Active Bug to Fix First (Mid-Session Handoff)

### Symptom
When a valid Google Gemini BYOK API key is entered and applied:
1. Open `⋮` **Workspace Preferences** -> click **Clear** (if any previous key existed) -> paste a valid Google Gemini key (`AIza...`) -> click **Apply**.
   - **Result (Expected):** The `<ReactBadge>` in the `Tailor Generative Surface` `<form>` header immediately updates to **`Google Gemini · gemini-3.8-flash (Ready)`**.
2. Click a different persona button in the `aria-label="Onboarding persona selector"` button group (e.g., switching from **FTE** to **Contractor**, **Vendor**, or **Ops Admin**).
   - **Actual Result:** `handleSelectPersona` triggers `streamPersonaSurface(nextPersona, "")`, which hits `POST /api/agent` with `x-ai-api-key` + `x-ai-provider: google`, and the badge switches to **`Built-in Fallback · schema_guard`** instead of **`Google Gemini · gemini-3.8-flash (Active)`**.
   - **Expected Result:** Switching between the 4 personas (or streaming with a valid Gemini/Groq key) should either succeed with live LLM output (`Google Gemini · gemini-3.8-flash (Active)`) or, if Google Gemini's structured output API rejects the JSON schema, we must fix the schema so Gemini structured output succeeds cleanly!

### Root-Cause Findings & Technical Premises
1. **Why it shifted from `invalid_api_key` to `schema_guard`:**
   - Originally `classifyProviderError()` in `app/api/agent/route.ts` defaulted every non-429 error to `'invalid_api_key'`. We updated `classifyProviderError()` so non-auth/non-429 errors classify as `'schema_guard'` and log the exact error via `console.error('[agent/route] BYOK stream error:', ...)`.
   - Because the badge now reports **`Built-in Fallback · schema_guard`**, the Gemini API key itself is valid (`200` auth), and the failure is specifically occurring either:
     - **Premise A (Google Gemini Structured Output JSON Schema Restrictions in `@ai-sdk/google`):** Google Gemini's `responseSchema` endpoint strictly rejects open-ended `type: 'object'` nodes with **no `properties` defined** (specifically `updateDataModel.properties.value: { type: 'object' }` and `updateComponents.properties.components.items: { type: 'object', required: ['id', 'component'], properties: { id: { type: 'string' }, component: { type: 'string' } } }` where the LLM emits extra component properties like `label`, `children`, `text`, `value`, `options`, etc., or Gemini API returns `400 INVALID_ARGUMENT: * GenerateContentRequest.generation_config.response_schema.properties[...]: properties: should be non-empty for OBJECT type`).
     - **Premise B (`sanitizeStructuredSurface()` Rejection):** Alternatively, Gemini returned an object where `createSurface.surfaceId` failed `UAX31_ID_REGEX` (`^[A-Za-z_][A-Za-z0-9_]*$`, e.g., containing hyphens `-`), or a component `id` contained hyphens, or `id: 'root'` was missing, triggering the `console.warn('[agent/route] BYOK output failed sanitizeStructuredSurface:', ...)` branch.
2. **Immediate Step 1 in New Session (Consolidated Diagnostic + Fix):**
   - Run a single diagnostic command to inspect the dev server terminal output (`[agent/route] BYOK stream error:` / `BYOK output failed sanitizeStructuredSurface:`), `git status -s` / `git diff app/api/agent/route.ts`, and `__tests__/agent-route.test.ts` into `~/Downloads/context.txt`.
   - Fix `app/api/agent/route.ts` so:
     1. Every `type: 'object'` in `A2UI_SURFACE_OUTPUT_SCHEMA` has non-empty `properties` (compatible with Google Gemini's `responseSchema` validator — e.g., represent component props or `updateDataModel` entries cleanly, or pass `providerOptions: { google: { structuredOutputs: false } }` / JSON-mode `Output.object` so Gemini does not fail on `OBJECT` with empty `properties`).
     2. `sanitizeStructuredSurface()` normalizes hyphenated IDs (e.g., replacing `-` with `_` to satisfy UAX #31) and validates cleanly without unnecessarily rejecting valid LLM surfaces.
   - Add a regression test in `__tests__/agent-route.test.ts` covering Gemini structured output schema compatibility and persona switching with an active BYOK key.

---

## Pre-Push Checklist (After Bug Fix)
1. Run Tier 1 gate: `pnpm typegen && pnpm lint && pnpm test && pnpm build`.
2. Run Tier 2 browser gate: `pnpm test:e2e` and `pnpm test:ui && pnpm test:ui:detail`.
3. Manually spot-check switching across all 4 personas in `pnpm dev` with a valid Gemini key (`Google Gemini · gemini-3.8-flash (Active)`) and clicking **Clear** (`Built-in Compiler · Instant`).
4. Commit and `git push -u origin main` to verify `.github/workflows/ci.yml` on GitHub.
