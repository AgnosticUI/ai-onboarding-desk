# Next Session Prompt — PRD v3.0 Vertical Guided Wizard & Header Wire Inspector

## Context & Current State
- **Completed & Verified (`PRD v2.0` + post-2.0 polish, all checks passing):**
  - Standardized BYOK streaming on Google Gemini (`@ai-sdk/google`, `gemini-3.8-flash`) with `APICallError` status classification, `schema_guard` fallback, and `invalid_api_key` circuit breaker.
  - Added preset pre-populated vs. required field summaries, clickable `Example:` prompt helper, progressive A2UI chunk rendering, `ops-policy` dropdown support, and Mermaid sequence diagrams in `README.md`.
  - Authored `docs/PRD_3.0.md` and created empty placeholders `components/client/WireInspectorDialog.tsx` and `components/client/WireInspectorDialogMount.tsx`.

## Next Task: Implement PRD v3.0 Iteratively (One File at a Time)
Follow `docs/PRD_3.0.md` step-by-step:
1. **Header Wire Inspector Dialog (`components/client/WireInspectorDialog.tsx`, `components/client/WireInspectorDialogMount.tsx`, `components/server/AppHeader.tsx`)**:
   - Build a header trigger button (`Wire Inspector · N frames`) opening a spacious `ReactDialog` (`Wire Messages`, `Live @path Data Model`, `Telemetry & Meta`) subscribed to `ag:a2ui-wire-snapshot`, and replace `/#audit-ledger` in `AppHeader.tsx`.
2. **Step-Level Validation (`lib/validation.ts` + `__tests__/validation.test.ts`)**:
   - Add `validateWizardStep(step, personaId, dataModel)` so Steps 2 -> 3 -> 4 gate forward progress while permitting backward navigation.
3. **Vertical Guided Onboarding Wizard (`components/client/AgentSurfaceIsland.tsx`)**:
   - Replace the flat form with a vertical `ReactTimeline` signpost paired with 4 gated `ReactCollapsible` sections (`1. Role & Intent`, `2. Identity & Organization`, `3. Role-Specific Provisioning`, `4. Compliance Gate & Submit`), projecting step-filtered A2UI components into `<AgA2uiSurface>` and removing the bottom `WireInspectorDrawer`.
4. **Docs & E2E (`README.md`, `e2e/sanity.spec.ts`)**:
   - Update `README.md` (W.I.R.E. table, SSR boundary notes, Mermaid Diagram #2) and `e2e/sanity.spec.ts` for the 4-step wizard and header Wire Inspector dialog.

## Verification
- Run `pnpm verify` (`typegen`, `lint`, `test`, `build`, `test:ui:ci`) and `pnpm test:e2e`, then update `docs/NEXT_PROMPT.md`.

## Next Step
Review `docs/PRD_3.0.md` and `docs/NEXT_PROMPT.md`. We are executing a directional UX pivot in **AI Onboarding Desk**—replacing the flat "goliath" single-card form with a refined TurboTax-style 4-step vertical guided wizard (`ReactTimeline` signpost rail + gated `ReactCollapsible` sections) and moving the A2UI Wire Inspector into a top-header `ReactDialog`. Empty placeholders `components/client/WireInspectorDialog.tsx` and `components/client/WireInspectorDialogMount.tsx` already exist on disk. Let's execute PRD v3.0 iteratively one verified file at a time, starting with Step 1 (`WireInspectorDialog.tsx`, `WireInspectorDialogMount.tsx`, and `components/server/AppHeader.tsx`).
