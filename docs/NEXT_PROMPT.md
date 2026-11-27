# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, co-develop logic + Vitest spec in the same response, explicit W.I.R.E. justification, and redirect any verification output to `~/Downloads/context.txt`).

## Verified State
- **Phase 1 (Tasks 1.1 – 1.5) Complete & Committed:**
  - Next.js `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `strict: true`.
  - Dependencies installed: `@agnosticui/a2ui-react@^2.0.0-alpha.5`, `@agnosticui/a2ui-lit@^2.0.0-alpha.5`, `agnosticui-core@^2.0.0-alpha.33`, `@a2ui/lit@^0.15.0`, `@a2ui/web_core@^0.15.0`, `lit@^3.3.3`, `ai@^7.0.183`, `@ai-sdk/openai@^4.0.125`, `vitest@^3.2.4`.
  - Grounding context generated at `.context/a2ui-context.md`.
  - `lib/catalog.ts` + `__tests__/catalog.test.ts` (4 tests), `lib/skins-data.ts` + `lib/skins.ts` + `__tests__/skins.test.ts` (4 tests), and `app/actions/preferences.ts` + `__tests__/preferences-action.test.ts` (3 tests) implemented and verified (`11/11` tests passing, `tsc --noEmit` & `eslint` clean).
  - `app/globals.css`, `app/layout.tsx`, `components/server/AppHeader.tsx`, and `components/client/OverflowSettingsMenu.tsx` implemented.
  - Note for Phase 5 (**Task 5.3**): Evaluate/migrate `OverflowSettingsMenu.tsx` to native `agnosticui-core` Web Components (`AgPopover` / `AgMenu` / `AgButton`) with SSR guards (`next/dynamic` `ssr: false` or guarded `customElements.define`) and `:not(:defined)` layout guards.

## Immediate Next Micro-Task: Task 2.1
Build `lib/validation.ts` defining typed domain models for all 4 onboarding personas (`fte`, `contractor`, `vendor`, `ops-policy`), data-model path contracts, and server-side validation rules matching client `ElementInternals` FACE constraints + companion Vitest spec `__tests__/validation.test.ts`.
