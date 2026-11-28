import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import {
  getCatalogGovernance,
  getCatalogSystemPrompt,
  isAllowedCatalogComponent,
} from '@/lib/catalog';

const require = createRequire(import.meta.url);
const diskCatalog = JSON.parse(
  readFileSync(require.resolve('@agnosticui/a2ui-lit/catalog.json'), 'utf-8')
) as { catalogId: string };

describe('lib/catalog governance loader', () => {
  it('loads the A2UI v1.0 AgnosticUI catalog metadata and all 45 components', () => {
    const bundle = getCatalogGovernance();

    expect(bundle.protocolVersion).toBe('1.0');
    expect(bundle.catalogId).toBe(diskCatalog.catalogId);
    expect(bundle.componentCount).toBe(45);
    expect(bundle.componentNames).toContain('AgText');
    expect(bundle.componentNames).toContain('AgCard');
    expect(bundle.componentNames).toContain('AgInput');
    expect(bundle.componentNames).toContain('AgCombobox');
    expect(bundle.componentNames).toContain('AgSelect');
    expect(bundle.componentNames).toContain('AgCheckbox');
    expect(bundle.componentNames).toContain('AgRadio');
    expect(bundle.componentNames).toContain('AgToggle');
    expect(bundle.componentNames).toContain('AgSlider');
    expect(bundle.componentNames).toContain('AgTimeline');
    expect(bundle.componentNames).toContain('AgButton');
    expect(bundle.functionNames).toContain('validateSurface');
  });

  it('returns the exact same memoized reference across repeated calls', () => {
    const first = getCatalogGovernance();
    const second = getCatalogGovernance();

    expect(first).toBe(second);
  });

  it('validates allowed vs disallowed component names in O(1)', () => {
    expect(isAllowedCatalogComponent('AgCard')).toBe(true);
    expect(isAllowedCatalogComponent('AgText')).toBe(true);
    expect(isAllowedCatalogComponent('UnknownWidget')).toBe(false);
    expect(isAllowedCatalogComponent('div')).toBe(false);
  });

  it('embeds SKILL.md, governed catalog rules, and persona-scoped @path contracts into the system prompt', () => {
    const basePrompt = getCatalogSystemPrompt();

    expect(basePrompt).toContain('AgnosticUI A2UI v1.0 Component Catalog Skill');
    expect(basePrompt).toContain(`Catalog ID: ${diskCatalog.catalogId}`);
    expect(basePrompt).toContain('Allowed Components (45):');
    expect(basePrompt).toContain('UAX #31');

    const ftePrompt = getCatalogSystemPrompt('fte');
    expect(ftePrompt).toContain('/fullName');
    expect(ftePrompt).toContain('/hardwareOs');
    expect(ftePrompt).toContain('personaId: "fte"');

    const contractorPrompt = getCatalogSystemPrompt('contractor');
    expect(contractorPrompt).toContain('/taxId');
    expect(contractorPrompt).toContain('/weeklyHours');
    expect(contractorPrompt).toContain('personaId: "contractor"');

    const vendorPrompt = getCatalogSystemPrompt('vendor');
    expect(vendorPrompt).toContain('/webhookUrl');
    expect(vendorPrompt).toContain('/soc2Attested');
    expect(vendorPrompt).toContain('personaId: "vendor"');

    const opsPrompt = getCatalogSystemPrompt('ops-policy');
    expect(opsPrompt).toContain('/slaHours');
    expect(opsPrompt).toContain('/requireDualApproval');
    expect(opsPrompt).toContain('personaId: "ops-policy"');
  });
});
