# PRD v3.0: Vertical Guided Onboarding Wizard & Header Wire Inspector Dialog
**Stack:** Next.js 16 (App Router, RSC, Server Actions, Route Handlers, `cacheComponents`) · React 19 · TypeScript · `@agnosticui/a2ui-react` · `agnosticui-core` (`ReactTimeline`, `ReactCollapsible`, `ReactDialog`) · Vercel AI SDK (`@ai-sdk/google`) · Playwright · `@rlevin/uirig`

---

## 1. Strategic Objectives & UX Pivot
PRD v2.0 established Google Gemini BYOK streaming, intent-aware prompt routing, and two-tier Playwright + `@rlevin/uirig` verification. **PRD v3.0** transforms the flat "goliath" single-card form into a progressive, guided **TurboTax-style vertical onboarding journey** while elevating protocol observability into a top-header dialog:

1. **Guided 4-Step Vertical Wizard (`ReactTimeline` + `ReactCollapsible`):**
   - Replace the monolithic form wall with 4 progressive, vertically stacked `ReactCollapsible` sections paired with a synchronized vertical `ReactTimeline` signpost rail on the left.
   - **Strict Forward Gating + Free Backward Editing:** Users work top-to-bottom. Future steps remain locked until the current step passes section-level FACE / schema validation, while completed steps remain unlocked so users can click backward via either the `ReactTimeline` signpost or `ReactCollapsible` header to revise inputs.
2. **A2UI Wire Inspector Promoted to Header `ReactDialog`:**
   - Remove the low-discoverability bottom `WireInspectorDrawer` and redundant `/#audit-ledger` anchor link in `AppHeader.tsx`.
   - Add a **Wire Inspector** trigger button (`with live frame count badge`) in `AppHeader.tsx` (via an `ssr: false` mount wrapper) that opens a spacious `ReactDialog` displaying **Wire Messages**, **Live `@path` Data Model**, and **`ag:meta` Telemetry**.
3. **Preserve SSR Hydration Boundaries & Existing Wire Contracts:**
   - Maintain zero `@lit/react` imports inside Server Components (`AppHeader.tsx`, `app/page.tsx`).
   - Keep `compilePersonaSurface()` and `POST /api/agent` wire formats backward-compatible with existing Vitest suites while projecting step-filtered A2UI sub-surfaces into `<AgA2uiSurface>` inside the active wizard step.

---

## 2. Visual Architecture & User Journey Diagrams

### 2.1 Vertical Wizard Layout & State Progression
```mermaid
flowchart LR
    subgraph Rail["Vertical Signpost (ReactTimeline)"]
        direction TB
        T1["● Step 1: Role & Intent<br/>(Completed ✓)"]
        T2["◉ Step 2: Identity & Entity<br/>(Active Step)"]
        T3["○ Step 3: Role Provisioning<br/>(Locked 🔒)"]
        T4["○ Step 4: Compliance & Submit<br/>(Locked 🔒)"]
        T1 --> T2 --> T3 --> T4
    end

    subgraph Steps["Gated Sections (ReactCollapsible)"]
        direction TB
        C1["[✓] 1. Role & Generative Intent<br/>Persona Cards · Scenario Presets · Prompt Bar"]
        C2["[▼] 2. Identity & Organization Details<br/>Active <AgA2uiSurface> subset + FACE Validate<br/>[Continue to Role Configuration ->]"]
        C3["[🔒] 3. Role-Specific Provisioning & Elections<br/>Unlocks after Step 2 passes validation"]
        C4["[🔒] 4. Compliance Gate & Final Submission<br/>Attestation + Summary + Submit Action"]
        C1 --- C2 --- C3 --- C4
    end

    T1 -. "Click to jump back" .-> C1
    T2 -. "Synchronized active state" .-> C2
```

### 2.2 Step Validation Gate & Header Wire Inspector Flow
```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Timeline as ReactTimeline<br/>(Vertical Signpost)
    participant Wizard as AgentSurfaceIsland<br/>(ReactCollapsible Steps)
    participant Surface as <AgA2uiSurface><br/>(Step-Filtered A2UI)
    participant Header as AppHeader -><br/>WireInspectorDialog
    participant Action as submitOnboardingAction<br/>("use server")

    User->>Wizard: Select Persona / Preset & click "Continue" (Step 1 -> 2)
    Wizard->>Surface: Project Step 2 A2UI components (preserving full dataModel)
    Surface-->>User: Render Identity & Tax/Org fields

    User->>Surface: Enter fields & click "Continue to Role Configuration"
    Wizard->>Surface: validate(true) + validateWizardStep(2, dataModel)
    alt Step 2 Invalid
        Surface-->>User: Show native ElementInternals FACE errors (block Step 3)
    else Step 2 Valid
        Wizard->>Timeline: Mark Step 2 Complete ✓ & unlock Step 3
        Wizard->>Surface: Project Step 3 Role Provisioning components
    end

    opt Inspect Protocol at Any Step
        User->>Header: Click "Wire Inspector (N frames)" in AppHeader
        Header-->>User: Open spacious ReactDialog (Wire JSON / @path Model / ag:meta)
    end

    User->>Wizard: Complete Step 3 -> Step 4 Attestation & Submit
    Wizard->>Action: submitOnboardingAction(personaId, fullDataModel)
    Action-->>User: Persist to RequestLedger & show Audit Record link
```

---

## 3. Step Partitioning Matrix Across All 4 Personas

Each persona's A2UI component tree (`lib/surfaces/{fte,contractor,vendor,ops-policy}.ts`) maps cleanly into the 4 wizard steps while sharing a single persistent `@path` data model:

| Step | Section Title | `fte` Fields | `contractor` Fields | `vendor` Fields | `ops-policy` Fields |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Role & Generative Intent** | Persona selector, Scenario Presets, Prompt bar, 4-step A2UI Pipeline bar | *(Same)* | *(Same)* | *(Same)* |
| **2** | **Identity & Organization** | `fullName`, `workEmail` | `contractorName`, `contactEmail`, `entityName`, `taxId` | `organizationName`, `technicalContactEmail` | `policyOwnerEmail`, `targetPersona` |
| **3** | **Role-Specific Configuration** | `hardwareOs`, `benefitsTier`, `provisionGithub`, `provisionSlack`, `fte_timeline` | `weeklyHours`, `accessScope` | `sandboxScope`, `webhookUrl` | `slaHours`, `requireDualApproval`, `policyNotes` |
| **4** | **Compliance Gate & Submit** | `securityAccepted` + Review Summary + `Submit FTE Onboarding` | `ndaAccepted` + Review Summary + `Submit Contractor Onboarding` | `soc2Attested` + Review Summary + `Issue Sandbox Credentials` | Review Summary + `Publish Policy Guardrail` |

---

## 4. Target Directory & File Changes

```text
├── docs/
│   ├── PRD_3.0.md                                   # NEW: Vertical wizard & header inspector specification
│   └── NEXT_PROMPT.md                               # UPDATED: Iterative step-by-step execution guide
├── lib/
│   └── validation.ts                                # UPDATED: Add `validateWizardStep(step, personaId, dataModel)`
├── components/
│   ├── server/
│   │   └── AppHeader.tsx                            # UPDATED: Replace `/#audit-ledger` link with `WireInspectorDialogMount`
│   └── client/
│       ├── WireInspectorDialog.tsx                  # NEW: Header trigger button + spacious `ReactDialog` inspector
│       ├── WireInspectorDialogMount.tsx             # NEW: `next/dynamic(..., { ssr: false })` wrapper for `AppHeader`
│       └── AgentSurfaceIsland.tsx                   # UPDATED: Vertical `ReactTimeline` + 4 gated `ReactCollapsible` steps
└── e2e/
    └── sanity.spec.ts                               # UPDATED: Cover step gating, backward edit, and header Wire Inspector dialog
```

---

## 5. Iterative Implementation Plan (One File at a Time)

- [x] **Phase 1 — Header Wire Inspector Dialog (`WireInspectorDialog.tsx` -> `WireInspectorDialogMount.tsx` -> `AppHeader.tsx`):**
  - Built `WireInspectorDialog.tsx` using `ReactDialog` (`open`, `onOpenChange`, `heading`, `showCloseButton`) listening to `ag:a2ui-wire-snapshot`.
  - Wrapped in `WireInspectorDialogMount.tsx` (`ssr: false`) and mounted in `AppHeader.tsx`.
  - Verified build & tests pass.
- [x] **Phase 2 — Step-Level Validation Helpers (`lib/validation.ts`):**
  - Added `validateWizardStep(step: 2 | 3 | 4, personaId: OnboardingPersonaId, dataModel: Record<string, unknown>)` reusing existing regex/field rules with unit tests in `__tests__/validation.test.ts`.
- [x] **Phase 3 — Vertical Guided Wizard (`lib/wizard-steps.ts` + `components/client/AgentSurfaceIsland.tsx` + `app/page.tsx`):**
  - Added pure step-projection helper `buildStepProjectedMessages` in `lib/wizard-steps.ts` with companion tests in `__tests__/wizard-steps.test.ts`.
  - Upgraded `AgentSurfaceIsland.tsx` to a 4-step guided wizard (`ReactTimeline` + 4 gated `ReactCollapsible` sections) projecting step-filtered A2UI component subsets into `<AgA2uiSurface>` while preserving the live `@path` data model and removing `WireInspectorDrawer.tsx`.
- [x] **Phase 4 — Documentation, E2E Update, & Full Verification (`README.md` + `e2e/sanity.spec.ts` + `pnpm verify`):**
  - Updated `README.md` (W.I.R.E. table, `WireInspectorDialogMount.tsx` SSR boundary notes, and Mermaid Diagram #2 for the 4-step vertical wizard).
  - Updated `e2e/sanity.spec.ts` for the 4-step wizard flow and header Wire Inspector dialog, and fixed dark-mode contrast on `ag-collapsible` and `ag-tabs`.
  - Verified `pnpm typegen && pnpm lint && pnpm test && pnpm build && pnpm test:e2e && pnpm test:ui:ci` all pass with 0 violations.
