# Next Session Prompt — AI Onboarding Desk (PRD v2.0 Complete · Spot-Check & Release Prep)

Follow `docs/SESSION_RULES.md` and `docs/PRD_2.0.md` strictly:
- Execute **one micro-task increment at a time** using strict baby-step TDD (`TEST -> RED -> IMPL -> GREEN`).
- Output **complete file blocks only** (no partial diffs or `// ...` placeholders).
- Maintain explicit **W.I.R.E. architectural justification** and strictly enforce the **SSR vs. `@lit/react` hydration boundary** (never import `agnosticui-core/*/react` or `@agnosticui/a2ui-react` inside React Server Components; confine all Lit/React wrappers behind `next/dynamic(..., { ssr: false })` client mounts).
- Derive `catalogId` exclusively from `@agnosticui/a2ui-lit/catalog.json`.
- Redirect all CLI verification output to `~/Downloads/context.txt` using compact single-line commands.
- Commit cleanly after every verified micro-task.

---

## Verified Baseline (PRD v2.0 Phases 1–5 Complete)
- **Repository:** `ai-onboarding-desk` (official `@agnosticui/a2ui-react` reference demo for `https://agnosticui.com`).
- **Stack:** Next.js `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`), React `19.3.0`, `@agnosticui/a2ui-react` `^2.0.0-alpha.6`, `agnosticui-core` `^2.0.0-alpha.33`, Vercel AI SDK `ai` `^7.0.183` (`@ai-sdk/google` + `@ai-sdk/groq`), Vitest `^3.2.7`, Playwright `^1.65.1`, `@rlevin/uirig` `^0.4.3`.
- **Current Verification State (All Passing):**
  - **Tier 1 (`pnpm typegen && pnpm lint && pnpm test && pnpm build`):** `34/34` Vitest tests across 9 suites passing; `next typegen`, `tsc --noEmit`, `eslint`, and `next build` (PPR) clean.
  - **Tier 2 Playwright (`pnpm test:e2e`):** `4/4` Chromium E2E behavioral sanity tests passing (`e2e/sanity.spec.ts`).
  - **Tier 2 uirig (`pnpm test:ui && pnpm test:ui:detail`):** `0 PASS` across `contrast`, `dark-mode`, `dom`, `cls` (`0`), `runtime`, and `stress` on both `http://localhost:3000` and `http://localhost:3000/requests/req_fte_1001` across `mobile` (`375x812`) and `desktop` (`1440x900`) in `light` and `dark` themes.
  - **CI/CD:** Two-tier GitHub Actions workflow configured in `.github/workflows/ci.yml`.

---

## Immediate Next Steps for New Session
1. **Interactive Local Walkthrough (`pnpm dev`):**
   - Start `pnpm dev` and manually verify:
     - All 4 one-click scenario preset chips (`Linux Staff Engineer + GitHub/Slack`, `20h/wk Security Contractor (W-9)`, `SOC2 Webhook Vendor Partner`, `Strict 12h Dual-Approval Ops Policy`) and natural-language intent auto-routing.
     - **Fill Valid Sample** -> **Check FACE** -> Submit -> Ledger wedge row animation -> `/requests/[id]` approval/rejection & immutable audit trail.
     - Free-tier BYOK provider switcher (**Google Gemini · Free Tier** / **Groq · Free Tier**) and explicit `Built-in Fallback` badge behavior on invalid keys.
     - `⋮` Workspace Preferences: Dark Mode (`data-theme="dark"` on `<html>`), 29 AgnosticUI skins, and `50% Demo Stream Speed` throttling.
2. **Pre-Push Documentation & Deployment Check:**
   - Review `README.md`, `docs/PRD_2.0.md`, and `.github/workflows/ci.yml`, address any polish items found during the interactive walkthrough, and push `main` to GitHub to verify the two-tier GitHub Actions pipeline end-to-end.
