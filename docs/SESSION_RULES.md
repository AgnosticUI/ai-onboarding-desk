# Session Rules & Pedantic Engineering Protocol

Follow these rules strictly across every turn of this build session:

## 1. Context Gathering via Consolidated CLI Blocks
- When lacking sufficient codebase, environment, or repository context to solve a task accurately, **do not guess** or ask for manual multi-file copy-pasting.
- Output a **single, copy-pasteable bash command block** that aggregates all needed read-only inspection commands (`ls`, `find`, `cat`, `git diff`, `git log`, `gh`, etc.) into a single text file in `~/Downloads/`:
  - **Format:** Wrap all commands in a grouped compound command:
    ```bash
    {
      echo "=== label/path ===";
      cat path/to/file;
    } > ~/Downloads/context.txt
    ```
  - **Clear Delimiters:** Prefix every distinct command or file dump with `echo "=== <label/path> ===";` so output is unambiguously parseable.
  - **Batching:** Combine all related file reads, directory listings, and status checks into one block per turn to minimize round-trips.
  - **Read-Only & Valid Syntax:** Ensure discovery commands are strictly non-destructive and valid POSIX/bash syntax (end internal commands with semicolons or newlines before the closing `}`).

## 2. Mandatory Grounding Sources & `a2ui-context.md` Bootstrap
- **Authoritative Sources Only:** Ground every implementation decision strictly in the uploaded context files rather than training memory:
  - **Next.js App Router patterns & APIs:** `.context/next-app-docs.md`
  - **React & Next.js performance/architecture rules (`vercel-react-best-practices`):** `.context/react-best-practices/AGENTS.md`
  - **React 19 component composition rules (`vercel-composition-patterns`):** `.context/composition-patterns/AGENTS.md`
  - **AgnosticUI & A2UI v1.0 types, hooks, wire messages, and tokens:** `.context/a2ui-context.md`

- **Mandatory `.context/a2ui-context.md` Generation Gate:** **Do NOT write any `@agnosticui/a2ui-react`, `@a2ui/*`, or `agnosticui-core` code from memory.** Immediately after installing `@agnosticui/a2ui-react` and `agnosticui-core` (Task 1.2), require the user to run this command and upload `.context/a2ui-context.md` before writing any A2UI or AgnosticUI code:
  ```bash
  mkdir -p .context && {
    printf "# AGNOSTICUI A2UI-REACT PACKAGE EXPORTS & TYPES\n\n"
    cat node_modules/@agnosticui/a2ui-react/package.json
    find node_modules/@agnosticui/a2ui-react -maxdepth 3  -name "*.d.ts" -o -name "SKILL.md" -o -name "README.md"  | sort | while IFS= read -r f; do
      printf "\n\n---\n# FILE: %s\n---\n\n" "\$f"
      cat "\$f"
    done
    printf "\n\n---\n# AGNOSTICUI-CORE STYLES\n---\n\n"
    ls -la node_modules/agnosticui-core/styles/
    printf "\n\n---\n# AGNOSTICUI A2UI CATALOG SCHEMA\n---\n\n"
    find node_modules/@agnosticui  -name "catalog.json" -o -name "SKILL.md"  | sort | while IFS= read -r f; do
      printf "\n\n---\n# FILE: %s\n---\n\n" "\$f"
      cat "\$f"
    done
  } > .context/a2ui-context.md && wc -c .context/a2ui-context.md
  ```
- **Explicit W.I.R.E. Architecture Justification:** For every file created or modified, explicitly state which **W.I.R.E.** primitive it uses, why alternatives were rejected, and cite the matching doc/rule file:
  - **W — Write (from UI):** Server Actions (`"use server"`) for UI-triggered mutations, cookie updates, and cache invalidation (`updateTag` / `revalidatePath`).
  - **I — Interact (in Browser):** Client Components (`"use client"`) pushed to leaf islands for React state, event handlers, browser APIs, and Web Component `ElementInternals` validation.
  - **R — Read (on Server):** React Server Components (`async function Page()`, `layout.tsx`, server subcomponents) for data fetching, catalog loading, and static/streamed UI rendering.
  - **E — Expose (HTTP Endpoints):** Route Handlers (`app/api/.../route.ts`) for external consumers, webhooks, or raw HTTP/SSE streams (such as Vercel AI SDK streaming), plus `proxy.ts` for pre-route request gating/rewrites.
- **Zero Hand-Authored Dependency Versions:** Never hand-write or guess package version numbers in `package.json`. Always scaffold new Next.js apps with `npx create-next-app@latest` and add packages exclusively via package manager CLI commands (`npm install <pkg>`), then inspect the resulting `package.json` and lockfile.

## 3. Zero Placeholders & Complete Blocks Only (No Surgical Edits)
- **Never** output partial snippets, isolated lines, or omission placeholders (such as `// ... existing code`, `// ... rest of code`, or `/* unchanged */`).
- Always provide the **entire, copy-pasteable enclosing semantic block** ready for direct replacement:
  - **Functions & Loops:** Output the complete function, method, routine, or loop body.
  - **Types & Interfaces:** Output the entire `interface`, `type`, `class`, or object definition.
  - **Large Files (>150 lines):** Never truncate or summarize untouched sections within a block. Split updates into complete, self-contained sequential parts (e.g., *Part 1: updated `interface Foo`*, *Part 2: updated `function bar`*) with clear top-level boundaries.

## 4. Work in Micro-Increments
- Never build an entire feature or multi-part file in one pass.
- Break tasks into the smallest logical steps possible. If a file takes 5 steps to build, build it across 5 separate turns.

## 5. Co-Develop Logic & Specs
- Whenever writing a function, logic fork, or behavioral routine, write its **companion test spec in the same response**.
- Every logic increment must be immediately runnable and verifiable.

## 6. Task Execution & Continuity
- Complete **one micro-task at a time**.
- Once a micro-task is verified complete, provide the exact commands/updates to:
  1. Stage and `git commit` the changes with a clear, scoped commit message.
  2. Update `PRD.md` to mark the micro-task complete (`[x]`).
  3. Update a session continuity file (`NEXT_PROMPT.md`) reflecting the current verified state and the immediate next micro-task.

## 7. Stop & Await Confirmation
- End every response with:
  1. A **1-sentence summary** of what was just built or verified.
  2. An explicit request for confirmation before moving to the next step.
- **Never** generate the next chunk until the user gives the go-ahead.

## 8. Single Source of Truth for Catalog URL (`@agnosticui/a2ui-lit/catalog.json`)
- **Never hardcode the AgnosticUI catalog URL literal** anywhere in application code, Route Handlers, Server Actions, client components, or Vitest specs (to prevent output formatters from stripping URL path segments).
- Always derive `catalogId` dynamically from `@agnosticui/a2ui-lit/catalog.json` via `getCatalogGovernance().catalogId` (or `AGNOSTIC_CATALOG_ID` exported from `@/lib/compiler`).
