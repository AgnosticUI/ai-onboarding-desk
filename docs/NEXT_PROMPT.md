# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, co-develop logic + Vitest spec in the same response, explicit W.I.R.E. justification, and redirect any verification output to `~/Downloads/context.txt`).

## Verified State
- **Tasks 1.1 – 1.3 Complete & Committed:**
  - Next.js `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `strict: true`.
  - Dependencies installed: `@agnosticui/a2ui-react@^2.0.0-alpha.5`, `@agnosticui/a2ui-lit@^2.0.0-alpha.5`, `agnosticui-core@^2.0.0-alpha.33`, `@a2ui/lit@^0.15.0`, `@a2ui/web_core@^0.15.0`, `lit@^3.3.3`, `ai@^7.0.183`, `@ai-sdk/openai@^4.0.125`, `vitest@^3.2.4`.
  - Grounding context generated at `.context/a2ui-context.md`.
  - `lib/catalog.ts` + `vitest.config.ts` + `__tests__/catalog.test.ts` implemented and verified (`4/4` tests passing, `tsc --noEmit` clean).
  - Inspected `app/layout.tsx`, `app/globals.css`, and `agnosticui-core/dist/styles/ag-tokens*.css` (`:where(html)` light tokens, `[data-theme="dark"]` dark tokens, `--ag-primary*` and `--ag-background*` custom properties).

## Immediate Next Micro-Task: Task 1.4
1. Build `lib/skins.ts` defining the 29 runtime AgnosticUI skins (`--ag-primary`, `--ag-primary-dark`, `--ag-primary-background`, `--ag-primary-text`, `--ag-primary-border`, `--ag-primary-rgb`), theme mode (`light` | `dark`), cookie constants, and server-safe cookie parser + companion Vitest spec `__tests__/skins.test.ts`.
2. Build `app/globals.css` (importing `agnosticui-core/styles/tokens.css`, `agnosticui-core/styles/tokens-dark.css`, and `:not(:defined)` zero-FOUC placeholder geometry for `a2ui-surface` and `ag-*` custom elements) and `app/layout.tsx` (using `<Suspense>` for `cookies()` per Next.js 16 `cacheComponents: true` rules so the static shell prerenders cleanly without blocking-route warnings).
