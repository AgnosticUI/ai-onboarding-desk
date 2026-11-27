# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, baby-step TDD `TEST -> RED -> IMPL -> GREEN`, explicit W.I.R.E. justification, derive `catalogId` exclusively from `@agnosticui/a2ui-lit/catalog.json`, and redirect all verification output to `~/Downloads/context.txt`).

## Verified State
- **Phase 1 (Tasks 1.1 – 1.5) & Phase 2 Tasks 2.1 – 2.2 Complete & Committed:**
  - `lib/catalog.ts` + `__tests__/catalog.test.ts` (4 tests)
  - `lib/skins-data.ts` + `lib/skins.ts` + `__tests__/skins.test.ts` (4 tests)
  - `app/actions/preferences.ts` + `__tests__/preferences-action.test.ts` (3 tests)
  - `lib/validation.ts` + `__tests__/validation.test.ts` (6 tests)
  - `lib/compiler.ts` + `lib/surfaces/{fte,contractor,vendor,ops-policy}.ts` + `__tests__/compiler.test.ts` (4 tests, `version: "1.0"`, `AGNOSTIC_CATALOG_ID` sourced from `getCatalogGovernance().catalogId`, UAX #31 IDs, `{"@path": "/..."}` bindings, and `action.event`)
  - Total: `21/21` Vitest tests passing across 5 suites, `tsc --noEmit` & `eslint` clean.

## Immediate Next Micro-Task: Task 2.3 (Baby-Step TDD)
Build `app/api/agent/route.ts` Route Handler streaming A2UI v1.0 wire messages over SSE (`text/event-stream`) supporting both the built-in deterministic compiler (zero-config default) and optional BYOK Vercel AI SDK `streamText` + companion Vitest spec `__tests__/agent-route.test.ts`.
