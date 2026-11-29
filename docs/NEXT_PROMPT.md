# Next Session Prompt — PRD v3.0 Phase 4: Docs, E2E & Full Verification

## Context & Current State
- **Completed & Verified (PRD v3.0 Phases 1–3, all 10 test files / 37 Vitest tests, `typegen`, `tsc`, `eslint`, and `next build` passing):**
  - **Phase 1**: Promoted A2UI Wire Inspector to `AppHeader.tsx` via `WireInspectorDialogMount.tsx` (`ssr: false`) and `WireInspectorDialog.tsx` (`ReactDialog` subscribed to `ag:a2ui-wire-snapshot`).
  - **Phase 2**: Added `validateWizardStep(step, personaId, dataModel)` in `lib/validation.ts` with unit tests in `__tests__/validation.test.ts`.
  - **Phase 3**: Created `lib/wizard-steps.ts` (`buildStepProjectedMessages`) + `__tests__/wizard-steps.test.ts`, upgraded `components/client/AgentSurfaceIsland.tsx` into the 4-step guided wizard (`ReactTimeline` + gated `ReactCollapsible` sections + step-projected `<AgA2uiSurface>`), updated `app/page.tsx`, and removed obsolete `components/client/WireInspectorDrawer.tsx`.

## Next Task: Complete PRD v3.0 Phase 4 (`README.md`, `e2e/sanity.spec.ts`, & Full CI Verification)
1. **Update `e2e/sanity.spec.ts`**:
   - Cover the 4-step vertical guided wizard flow (Step 1 preset/persona selection → Step 2 forward validation gate & identity fields → Step 3 provisioning fields → Step 4 live summary, attestation, and submit to audit ledger) plus opening the header **Wire Inspector** dialog.
2. **Update `README.md`**:
   - Update the W.I.R.E. architecture table, `WireInspectorDialogMount.tsx` SSR boundary documentation, and Mermaid sequence diagram for the 4-step guided wizard.
3. **Run Full Verification Suite**:
   - Run `pnpm typegen && pnpm lint && pnpm test && pnpm build && pnpm test:e2e && pnpm test:ui:ci` and check off Phase 4 in `docs/PRD_3.0.md`.

## Next Step
Start by inspecting `e2e/sanity.spec.ts` and `README.md` via a single read-only discovery command so we can update `e2e/sanity.spec.ts` first, verify `pnpm test:e2e` and `pnpm test:ui:ci`, and then update `README.md`.
