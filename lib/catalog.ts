import 'server-only';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import catalogJson from '@agnosticui/a2ui-lit/catalog.json';
import { cache } from 'react';
import { PERSONA_METADATA, type OnboardingPersonaId } from '@/lib/validation';

export interface AgnosticUICatalogSchema {
  protocolVersion: string;
  catalogId: string;
  instructions: string;
  components: Record<string, Record<string, unknown>>;
  functions?: Record<string, Record<string, unknown>>;
  $defs?: Record<string, unknown>;
}

export interface CatalogGovernanceBundle {
  protocolVersion: string;
  catalogId: string;
  instructions: string;
  componentNames: readonly string[];
  componentCount: number;
  allowedComponentSet: ReadonlySet<string>;
  components: Readonly<Record<string, Record<string, unknown>>>;
  functionNames: readonly string[];
  skillMarkdown: string;
}

const rawCatalog = catalogJson as unknown as AgnosticUICatalogSchema;

const rawSkillMarkdown: string = readFileSync(
  join(process.cwd(), 'node_modules/@agnosticui/a2ui-lit/SKILL.md'),
  'utf-8'
);

const frozenComponentNames: readonly string[] = Object.freeze(
  Object.keys(rawCatalog.components)
);

const frozenFunctionNames: readonly string[] = Object.freeze(
  Object.keys(rawCatalog.functions ?? {})
);

const allowedComponents: ReadonlySet<string> = new Set(frozenComponentNames);

const governanceBundle: CatalogGovernanceBundle = Object.freeze({
  protocolVersion: rawCatalog.protocolVersion,
  catalogId: rawCatalog.catalogId,
  instructions: rawCatalog.instructions,
  componentNames: frozenComponentNames,
  componentCount: frozenComponentNames.length,
  allowedComponentSet: allowedComponents,
  components: Object.freeze({ ...rawCatalog.components }),
  functionNames: frozenFunctionNames,
  skillMarkdown: rawSkillMarkdown,
});

const PERSONA_DATA_CONTRACTS: Readonly<Record<OnboardingPersonaId, readonly string[]>> =
  Object.freeze({
    fte: Object.freeze([
      '`/fullName` (string, required): Full legal name',
      '`/workEmail` (string email, required): Corporate email address',
      '`/hardwareOs` (string enum: `"macos-arm64"` | `"linux-ubuntu"` | `"windows-11"`, required)',
      '`/benefitsTier` (string enum: `"standard-plus"` | `"family-premier"` | `"global-eor"`, required)',
      '`/provisionGithub` (boolean): Provision GitHub Enterprise seat',
      '`/provisionSlack` (boolean): Auto-join engineering Slack channels',
      '`/securityAccepted` (boolean, required): Information Security policy acknowledgment',
    ]),
    contractor: Object.freeze([
      '`/contractorName` (string, required): Contractor full name',
      '`/contactEmail` (string email, required): Contact email address',
      '`/entityName` (string, required): Legal tax entity or LLC name',
      '`/taxId` (string regex `^(\\d{2}-\\d{7}|\\d{3}-\\d{2}-\\d{4})$`, required, name `"taxId"`): EIN or SSN',
      '`/weeklyHours` (number 5..40, required): Weekly hour cap',
      '`/accessScope` (string enum: `"staging-readonly"` | `"staging-deploy"` | `"sandbox-repo"`): Least-privilege scope',
      '`/ndaAccepted` (boolean, required): Mutual NDA acceptance',
    ]),
    vendor: Object.freeze([
      '`/organizationName` (string, required): Vendor organization name',
      '`/technicalContactEmail` (string email, required): Technical security contact email',
      '`/sandboxScope` (string enum: `"webhooks:read_write"` | `"directory:read"` | `"audit:stream"`, required)',
      '`/webhookUrl` (string https URL, required, name `"webhookUrl"`): HTTPS webhook callback URL',
      '`/soc2Attested` (boolean, required): SOC2 Type II / ISO 27001 attestation',
    ]),
    'ops-policy': Object.freeze([
      '`/policyOwnerEmail` (string email, required): Ops Admin approver email',
      '`/targetPersona` (string enum: `"fte"` | `"contractor"` | `"vendor"`, required)',
      '`/slaHours` (number 1..72, required): Approval SLA window in hours',
      '`/requireDualApproval` (boolean): Require Security + Hiring Manager dual sign-off',
      '`/policyNotes` (string min 6 chars, required): Policy rule description',
    ]),
  });

/**
 * Per-request deduplicated loader for the AgnosticUI A2UI v1.0 catalog & SKILL.md.
 * Safe for Next.js 16 Cache Components prerendering (static JSON bundle + process.cwd() SKILL.md).
 */
export const getCatalogGovernance = cache((): CatalogGovernanceBundle => {
  return governanceBundle;
});

/**
 * Fast O(1) membership check verifying a component name exists in the governed catalog.
 */
export function isAllowedCatalogComponent(componentName: string): boolean {
  return allowedComponents.has(componentName);
}

/**
 * Validates that every key on an LLM-generated component object (`id` + catalog properties)
 * is explicitly allowed by `catalog.json` (`unevaluatedProperties: false`), preventing
 * unrecognized props like `pattern` on `AgInput` from reaching the client renderer.
 */
export function validateCatalogComponent(
  component: Record<string, unknown>
): boolean {
  const tag = component.component;
  if (typeof tag !== 'string' || !allowedComponents.has(tag)) {
    return false;
  }

  const schemaEntry = rawCatalog.components[tag];
  if (!schemaEntry || typeof schemaEntry !== 'object') {
    return false;
  }

  const propsRecord = schemaEntry.properties;
  if (typeof propsRecord !== 'object' || propsRecord === null) {
    return false;
  }

  const allowedKeys = new Set<string>(['id', ...Object.keys(propsRecord)]);
  for (const key of Object.keys(component)) {
    if (!allowedKeys.has(key)) {
      return false;
    }
  }

  return true;
}

/**
 * Builds a deterministic system prompt grounded in the governed catalog, SKILL.md,
 * and optional persona-specific `@path` data model contract for BYOK LLM streaming.
 */
export const getCatalogSystemPrompt = cache(
  (personaId?: OnboardingPersonaId): string => {
    const bundle = getCatalogGovernance();
    const lines: string[] = [
      bundle.skillMarkdown.trim(),
      '',
      '## Governed Catalog Enforcement',
      `- Protocol Version: ${bundle.protocolVersion}`,
      `- Catalog ID: ${bundle.catalogId}`,
      `- Allowed Components (${bundle.componentCount}): ${bundle.componentNames.join(', ')}`,
      `- Allowed Functions (${bundle.functionNames.length}): ${bundle.functionNames.join(', ')}`,
      `- Instructions: ${bundle.instructions}`,
    ];

    if (personaId) {
      const persona = PERSONA_METADATA[personaId];
      const fields = PERSONA_DATA_CONTRACTS[personaId];
      lines.push(
        '',
        `## Target Persona Data Contract (${persona.label} · \`${persona.id}\`)`,
        '- Root component MUST have `id: "root"` and conform strictly to catalog properties (`unevaluatedProperties: false`; never invent keys like `pattern` on `AgInput` or `options` on `AgSelect`—use `AgCombobox` for option lists).',
        '- Bind form controls using `{ "@path": "/<fieldKey>" }` matching these exact initialDataModel keys:',
        ...fields.map((field) => `  - ${field}`),
        `- Primary submit AgButton MUST include \`action: { event: { name: "submit_onboarding", context: { personaId: "${persona.id}" } } }\`.`
      );
    }

    return lines.join('\n');
  }
);
