import 'server-only';

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { cache } from 'react';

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

const require = createRequire(import.meta.url);

// Hoist static package file I/O to module level (vercel-react-best-practices §3.5)
const rawCatalog: AgnosticUICatalogSchema = JSON.parse(
  readFileSync(require.resolve('@agnosticui/a2ui-lit/catalog.json'), 'utf-8')
);

const rawSkillMarkdown: string = readFileSync(
  require.resolve('@agnosticui/a2ui-lit/SKILL.md'),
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

/**
 * Per-request deduplicated loader for the AgnosticUI A2UI v1.0 catalog & SKILL.md.
 * Safe for Next.js 16 Cache Components prerendering (predictable module-level static I/O).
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
 * Builds a deterministic system prompt grounded in the governed catalog and SKILL.md
 * for BYOK LLM streaming in Route Handlers.
 */
export const getCatalogSystemPrompt = cache((): string => {
  const bundle = getCatalogGovernance();
  return [
    bundle.skillMarkdown.trim(),
    '',
    '## Governed Catalog Enforcement',
    `- Protocol Version: ${bundle.protocolVersion}`,
    `- Catalog ID: ${bundle.catalogId}`,
    `- Allowed Components (${bundle.componentCount}): ${bundle.componentNames.join(', ')}`,
    `- Allowed Functions (${bundle.functionNames.length}): ${bundle.functionNames.join(', ')}`,
    `- Instructions: ${bundle.instructions}`,
  ].join('\n');
});
