# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, baby-step TDD `TEST -> RED -> IMPL -> GREEN`, explicit W.I.R.E. justification, derive `catalogId` exclusively from `@agnosticui/a2ui-lit/catalog.json`, and redirect all verification output to `~/Downloads/context.txt`).

## Verified State
- **Phases 1–4 (Tasks 1.1 – 4.4) Complete & Committed:**
  - `lib/catalog.ts` + `__tests__/catalog.test.ts` (4 tests)
  - `lib/skins-data.ts` + `lib/skins.ts` + `__tests__/skins.test.ts` (4 tests)
  - `app/actions/preferences.ts` + `__tests__/preferences-action.test.ts` (3 tests)
  - `lib/validation.ts` + `__tests__/validation.test.ts` (6 tests)
  - `lib/compiler.ts` + `lib/surfaces/{fte,contractor,vendor,ops-policy}.ts` + `__tests__/compiler.test.ts` (4 tests)
  - `app/api/agent/route.ts` + `__tests__/agent-route.test.ts` (3 tests)
  - `lib/sse-client.ts` + `__tests__/sse-client.test.ts` (1 test), `components/client/WireInspectorDrawer.tsx`, and `components/client/AgentSurfaceIsland.tsx`
  - `lib/store.ts` + `__tests__/store.test.ts` (2 tests)
  - `app/actions/onboarding.ts` + `__tests__/onboarding-action.test.ts` (3 tests)
  - `components/server/RequestLedger.tsx`, `app/page.tsx`, `components/client/RequestReviewPanel.tsx` (`ReactFieldset` + `ReactInput` + `ReactButton` FACE form), and `app/requests/[id]/page.tsx` (`async` `params`)
  - Total: `30/30` Vitest tests passing across 9 suites, `tsc --noEmit` & `eslint` clean.

## Immediate Next Micro-Task: Phase 5 (Tasks 5.1 – 5.3)
1. **Task 5.1:** Run `npx next typegen && npm test && npx tsc --noEmit && npm run lint && npm run build` and confirm zero build/typegen warnings.
2. **Task 5.2:** Write architectural `README.md` explaining W.I.R.E. boundaries, RSC vs. Web Component zero-FOUC hydration strategy, and A2UI v1.0 wire flow.
3. **Task 5.3:** Evaluate replacing plain HTML trigger/controls inside `components/client/OverflowSettingsMenu.tsx` with AgnosticUI primitives (`ReactButton` / `ReactPopover` / `ReactMenu` from `agnosticui-core`) while preserving keyboard focus accessibility and zero CLS.
