# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, co-develop logic + Vitest spec in the same response, explicit W.I.R.E. justification, and redirect any verification output to `~/Downloads/context.txt`).

## Verified State
- **Phase 1 (Tasks 1.1 – 1.5) & Task 2.1 Complete & Committed:**
  - `lib/catalog.ts` + `__tests__/catalog.test.ts` (4 tests)
  - `lib/skins-data.ts` + `lib/skins.ts` + `__tests__/skins.test.ts` (4 tests)
  - `app/actions/preferences.ts` + `__tests__/preferences-action.test.ts` (3 tests)
  - `lib/validation.ts` + `__tests__/validation.test.ts` (6 tests via Red-Green-Refactor TDD covering `fte`, `contractor`, `vendor`, and `ops-policy` schemas)
  - `app/globals.css`, `app/layout.tsx`, `components/server/AppHeader.tsx`, and `components/client/OverflowSettingsMenu.tsx`

## Immediate Next Micro-Task: Task 2.2
Build `lib/compiler.ts` (deterministic A2UI v1.0 wire generator for all 4 personas, enforcing `version: "v1.0"`, `catalogId: "https://agnosticui.com"`, UAX #31 component IDs, `@path` bindings, and FACE validation rules matching `lib/validation.ts`) + companion Vitest spec `__tests__/compiler.test.ts`.
