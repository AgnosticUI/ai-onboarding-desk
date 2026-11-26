# Next Session Prompt — AI Onboarding Desk

Follow `docs/SESSION_RULES.md` strictly (one micro-increment at a time, complete blocks only, co-develop logic + Vitest spec in the same response, explicit W.I.R.E. justification, and redirect any verification output to `~/Downloads/context.txt`).

## Verified State
- **Task 1.1 & Task 1.2 Complete:**
  - Next.js `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, TypeScript `strict: true`.
  - Installed `@agnosticui/a2ui-react@^2.0.0-alpha.5`, `@agnosticui/a2ui-lit@^2.0.0-alpha.5`, `agnosticui-core@^2.0.0-alpha.33`, `@a2ui/lit@^0.15.0`, `@a2ui/web_core@^0.15.0`, `lit@^3.3.3`, `ai@^7.0.183`, `@ai-sdk/openai@^4.0.125`, and `vitest@^5.1.2` (`npm test` -> `vitest run`).
  - Grounding context generated at `.context/a2ui-context.md` (exports `@agnosticui/a2ui-lit/catalog.json` and `@agnosticui/a2ui-lit/SKILL.md`).

## Immediate Next Micro-Task: Task 1.3
Build `lib/catalog.ts` (server-only `React.cache()` loader for `agnosticui-catalog.json` & `SKILL.md`) + its companion Vitest spec `__tests__/catalog.test.ts` (verify `server-only` import if needed, `cache()` deduplication, `protocolVersion: "1.0"`, `catalogId: "https://agnosticui.com"`, and all 45 catalog component names).
