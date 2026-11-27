# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, baby-step TDD `TEST -> RED -> IMPL -> GREEN`, explicit W.I.R.E. justification, derive `catalogId` exclusively from `@agnosticui/a2ui-lit/catalog.json`, and redirect all verification output to `~/Downloads/context.txt`).

## Verified State
- **Phase 1 (Tasks 1.1 – 1.5) & Phase 2 (Tasks 2.1 – 2.3) Complete & Committed:**
  - `lib/catalog.ts` + `__tests__/catalog.test.ts` (4 tests)
  - `lib/skins-data.ts` + `lib/skins.ts` + `__tests__/skins.test.ts` (4 tests)
  - `app/actions/preferences.ts` + `__tests__/preferences-action.test.ts` (3 tests)
  - `lib/validation.ts` + `__tests__/validation.test.ts` (6 tests)
  - `lib/compiler.ts` + `lib/surfaces/{fte,contractor,vendor,ops-policy}.ts` + `__tests__/compiler.test.ts` (4 tests)
  - `app/api/agent/route.ts` + `__tests__/agent-route.test.ts` (3 tests, SSE `text/event-stream` for both zero-config compiler and BYOK Vercel AI SDK `streamText` with catalog sanitization)
  - Total: `24/24` Vitest tests passing across 6 suites, `tsc --noEmit` & `eslint` clean.

## Immediate Next Micro-Task: Task 3.1
Inspect `@agnosticui/a2ui-react` exports in `.context/a2ui-context.md` (or `node_modules/@agnosticui/a2ui-react/dist/index.d.ts`) first, then build `components/client/AgentSurfaceIsland.tsx` wrapping `<AgA2uiSurface>`, `useA2uiSurface`, SSE stream ingestion from `/api/agent`, and `runSurfaceValidation()` FACE validation gate.
