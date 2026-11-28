# Next Session Prompt — AI Onboarding Desk (PRD v2.0 Sprint)

Follow `docs/SESSION_RULES.md` and `docs/PRD_2.0.md` strictly:
- Execute **one micro-task increment at a time** using strict baby-step TDD (`TEST -> RED -> IMPL -> GREEN`).
- Output **complete file blocks only** (no partial diffs or `// ...` placeholders).
- Maintain explicit **W.I.R.E. architectural justification** and strictly enforce the **SSR vs. `@lit/react` hydration boundary** (never import `agnosticui-core/*/react` or `@agnosticui/a2ui-react` inside React Server Components; confine all Lit/React wrappers behind `next/dynamic(..., { ssr: false })` client mounts).
- Derive `catalogId` exclusively from `@agnosticui/a2ui-lit/catalog.json`.
- Redirect all CLI verification output to `~/Downloads/context.txt` using compact single-line commands.
- Upon completing each task, mark its checkbox `- [x]` in `docs/PRD_2.0.md` and commit cleanly.

---

## Verified Baseline (v1.0 Complete)
- **Repository:** `ai-onboarding-desk` (official `@agnosticui/a2ui-react` reference demo for `https://www.agnosticui.com/docs/a2ui`).
- **Stack:** Next.js `16.4.6` (`cacheComponents: true`), React `19.3.0`, `@agnosticui/a2ui-react` `^2.0.0-alpha.6`, `agnosticui-core` `^2.0.0-alpha.33`, `ai` `^7.0.183`, Vitest `^3.2.7`.
- **Current Test & Build State:** `30/30` Vitest tests passing across 9 suites; `next typegen`, `tsc --noEmit`, `eslint`, and `next build` clean.
- **Blueprint:** All requirements, edge cases, file changes, and checkboxes are defined in `docs/PRD_2.0.md`.

---

## Immediate Next Micro-Task: Phase 1 — Task 1.1
Begin **Phase 1: Intent-Aware Prompt Routing & Adaptive Surface Compiler** from `docs/PRD_2.0.md`:

- [ ] **Task 1.1:** Add `detectPersonaFromPrompt()`, one-click `SCENARIO_PRESETS`, and `buildSampleDataModel()` per persona in `lib/validation.ts` + companion unit tests in `__tests__/validation.test.ts`.

### Steps for Task 1.1:
1. Inspect `lib/validation.ts` and `__tests__/validation.test.ts` (or confirm their exact current state) and write failing unit tests in `__tests__/validation.test.ts` covering:
   - `detectPersonaFromPrompt(prompt, fallbackPersona)` resolving `'fte'`, `'contractor'`, `'vendor'`, and `'ops-policy'` from natural-language intent keywords while preserving `fallbackPersona` when ambiguous.
   - `SCENARIO_PRESETS` containing 4 valid presets mapped to each `OnboardingPersonaId`.
   - `buildSampleDataModel(personaId)` returning payloads that pass `validatePersonaSubmission(personaId, payload)` with `ok: true` for all 4 personas.
2. Implement `detectPersonaFromPrompt()`, `SCENARIO_PRESETS`, and `buildSampleDataModel()` in `lib/validation.ts`.
3. Run `npm test && npm run typecheck && npm run lint` (redirected to `~/Downloads/context.txt`), update `- [x] **Task 1.1**` in `docs/PRD_2.0.md`, and proceed to **Task 1.2**.
