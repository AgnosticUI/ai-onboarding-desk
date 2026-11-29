# Next Session Prompt — BYOK Invalid Key UX Polish

## Context & Current State
- **Completed & Verified (`pnpm test` 35/35 passing, `pnpm typegen`, `pnpm lint`, `pnpm build` clean):**
  - Migrated Google BYOK model from retired `gemini-2.5-flash` to `gemini-3.8-flash` across `app/api/agent/route.ts`, `components/client/AgentSurfaceIsland.tsx`, `components/client/OverflowSettingsMenu.tsx`, tests, and docs.
  - Configured `@ai-sdk/google` with `structuredOutputs: false` and `thinkingConfig: { thinkingBudget: 0 }`, added UAX #31 ID normalization (`normalizeUax31Id`) in `sanitizeStructuredSurface`, and captured `streamText` `onError` with `maxRetries: 1` so `503 UNAVAILABLE` / high-demand errors classify accurately as `rate_limited`.

## Next Task: Handle `invalid_api_key` Gracefully in Client UX
When `POST /api/agent` falls back with `fallbackReason === 'invalid_api_key'`:
1. **`components/client/AgentSurfaceIsland.tsx`**:
   - Surface a clear, non-intrusive inline helper message (or status hint next to the badge / settings trigger) explaining that the stored API key was rejected and linking/opening the BYOK Settings menu to update or clear it.
   - Optionally avoid repeatedly hitting the provider with a known-invalid key until the user updates or clears the key in `sessionStorage` (while continuing to auto-retry transient `rate_limited` / `503` fallbacks on subsequent persona tab clicks).
2. **`__tests__/`**:
   - Add unit/component test coverage verifying that `invalid_api_key` fallback surfaces the remediation hint and resets cleanly when a new key is applied or cleared.
3. **Verification**:
   - Run `pnpm test && pnpm typegen && pnpm lint && pnpm build` and update `docs/NEXT_PROMPT.md`.
