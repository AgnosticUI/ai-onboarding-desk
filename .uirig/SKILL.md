---
name: uirig-ui-verification
description: First-line-of-defense live-viewport UI quality gate for design tokens, light/dark contrast parity, geometric stress overflow, CLS, and DOM/AX integrity.
---

# `uirig` (`@rlevin/uirig`): Deterministic UI Verification Gate

Run `uirig` after modifying HTML, CSS, Web Components, or UI templates to verify rendered quality in a real headless browser before running heavier audits (`axe-core`, Lighthouse).

## Closed-Loop Agent Workflow

1. **Static Authoring & Refactoring with Google Modern Web Guidance (Agent Skill + CLI):**
   - When the **Google Modern Web Guidance** skill/CLI (`npx modern-web-guidance`) is installed, query it before authoring new UI patterns (`search` / `retrieve`) or run `legacy-scan` when modernizing existing source files so code targets project Baseline standards.
2. **Live Runtime Verification with `uirig` (MCP Server + CLI — Mandatory Gate):**
   - Run the deterministic JSON verification gate using `uirig.config.json` or directly against a URL / standalone `.html` file:
     ```bash
     npx @rlevin/uirig check --json
     npx @rlevin/uirig http://localhost:3000 --auto-tokens --group-by-root --spatial-brief --top=5 --json
     npx @rlevin/uirig ./dist/index.html --json
     ```
   *(Replace `http://localhost:3000` with your dev server URL, e.g. `http://localhost:5173`. If `@rlevin/uirig` is already installed in `node_modules`, `npx uirig ...` works interchangeably.)*
3. **Inspect `stdout` JSON & POSIX Exit Code:**
   - `0` (`"passed": true`): All 6 engines (`tokens`, `contrast`, `dark-mode`, `stress`, `cls`, `dom`) and runtime JS checks passed. Task is complete.
   - `1`: Design token drift (`tokens`), light/dark WCAG contrast failure (`contrast`, `dark-mode`), DOM/ARIA/computed AX tree (`ax_empty_name`, `ax_hidden_focus`) violation (`dom`), or uncaught runtime JS error.
   - `2`: Structural layout break (`stress`: container overflow, `100vw` scrollbar bleed, squished avatar, `<24px` tap target) or CLS budget breach (`cls`).
4. **Patch & Re-Verify:**
   - Inspect `violations[]` using `hostComponent`, `a2ui`, `sourceFile` / `lineNumber`, `unifiedDiff`, `selector`, `suggestedToken`, and `remediationAdvice`.
   - Prefer `suggestedToken` CSS custom properties over hardcoded values, and re-run `uirig` until `exitCode` is `0`.
