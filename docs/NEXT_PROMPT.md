# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, co-develop logic + Vitest spec in the same response, explicit W.I.R.E. justification, and redirect any verification output to `~/Downloads/context.txt`).

## Verified State
- **Tasks 1.1 – 1.4 Complete & Committed:**
  - Next.js `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `strict: true`.
  - Dependencies installed: `@agnosticui/a2ui-react@^2.0.0-alpha.5`, `@agnosticui/a2ui-lit@^2.0.0-alpha.5`, `agnosticui-core@^2.0.0-alpha.33`, `@a2ui/lit@^0.15.0`, `@a2ui/web_core@^0.15.0`, `lit@^3.3.3`, `ai@^7.0.183`, `@ai-sdk/openai@^4.0.125`, `vitest@^3.2.4`.
  - Grounding context generated at `.context/a2ui-context.md`.
  - `lib/catalog.ts` + `__tests__/catalog.test.ts` (4 tests) and `lib/skins-data.ts` + `lib/skins.ts` + `__tests__/skins.test.ts` (4 tests) implemented and verified (`8/8` tests passing, `tsc --noEmit` & `eslint` clean).
  - `app/globals.css` (`agnosticui-core/styles/tokens.css`, `agnosticui-core/styles/tokens-dark.css`, `:not(:defined)` zero-FOUC placeholder geometry) and `app/layout.tsx` (`PersonalizedShell` + `StaticShellFallback` behind `<Suspense>`) implemented.

## Immediate Next Micro-Task: Task 1.5
1. Build `app/actions/preferences.ts` (`"use server"` Server Action validating and persisting theme/skin cookies via `cookies().set()` with `httpOnly`, `sameSite: 'lax'`, `path: '/'`, and calling `revalidatePath('/')`) + companion Vitest spec `__tests__/preferences-action.test.ts`.
2. Build `components/client/OverflowSettingsMenu.tsx` (understated `⋮` header overflow menu for toggling Light/Dark mode, selecting from the 29 AgnosticUI skins grouped by category, and optionally entering a session BYOK OpenAI API key stored in `sessionStorage`) and `components/server/AppHeader.tsx` (RSC reading `getCatalogGovernance()` and initial theme/skin cookies inside `<Suspense>`).
