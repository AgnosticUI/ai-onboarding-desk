# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, baby-step TDD `TEST -> RED -> IMPL -> GREEN`, explicit W.I.R.E. justification, derive `catalogId` exclusively from `@agnosticui/a2ui-lit/catalog.json`, and redirect all verification output to `~/Downloads/context.txt`).

## Verified State
- **Phase 1 (Tasks 1.1 – 1.5), Phase 2 (Tasks 2.1 – 2.3), & Phase 3 (Tasks 3.1 – 3.2) Complete & Committed:**
  - `lib/catalog.ts` + `__tests__/catalog.test.ts` (4 tests)
  - `lib/skins-data.ts` + `lib/skins.ts` + `__tests__/skins.test.ts` (4 tests)
  - `app/actions/preferences.ts` + `__tests__/preferences-action.test.ts` (3 tests)
  - `lib/validation.ts` + `__tests__/validation.test.ts` (6 tests)
  - `lib/compiler.ts` + `lib/surfaces/{fte,contractor,vendor,ops-policy}.ts` + `__tests__/compiler.test.ts` (4 tests)
  - `app/api/agent/route.ts` + `__tests__/agent-route.test.ts` (3 tests)
  - `lib/sse-client.ts` + `__tests__/sse-client.test.ts` (1 test), `components/client/WireInspectorDrawer.tsx`, and `components/client/AgentSurfaceIsland.tsx`
  - Total: `25/25` Vitest tests passing across 7 suites, `tsc --noEmit` & `eslint` clean.

## Immediate Next Micro-Task: Task 4.1 (Baby-Step TDD)
Build `lib/store.ts` (server-side typed onboarding request & audit trail store seeded with realistic Day-1 records across personas, supporting `listOnboardingRequests`, `getOnboardingRequestById`, `createOnboardingRequest`, and `reviewOnboardingRequest`) + companion Vitest spec `__tests__/store.test.ts`.
