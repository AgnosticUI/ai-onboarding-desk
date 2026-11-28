import { describe, expect, it } from 'vitest';
import { getCatalogGovernance, isAllowedCatalogComponent } from '@/lib/catalog';
import { A2UI_PROTOCOL_VERSION, compilePersonaSurface } from '@/lib/compiler';
import { PERSONA_LIST } from '@/lib/validation';

describe('lib/compiler A2UI v1.0 wire generator', () => {
  it('emits valid A2UI v1.0 messages with governed catalog components, UAX #31 IDs, and strict schema keys for all 4 personas', () => {
    const catalog = getCatalogGovernance();

    for (const persona of PERSONA_LIST) {
      const messages = compilePersonaSurface(persona.id);

      expect(messages).toHaveLength(3);

      const [createMsg, componentsMsg, dataModelMsg] = messages;
      expect(createMsg.version).toBe(A2UI_PROTOCOL_VERSION);
      expect(createMsg.createSurface.catalogId).toBe(catalog.catalogId);
      expect(createMsg.createSurface.surfaceId).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);

      expect(componentsMsg.version).toBe(A2UI_PROTOCOL_VERSION);
      const componentIds = new Set<string>();
      for (const comp of componentsMsg.updateComponents.components) {
        expect(comp.id).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
        expect(isAllowedCatalogComponent(comp.component)).toBe(true);
        componentIds.add(comp.id);

        // Enforce catalog.json unevaluatedProperties: false per component schema
        const schema = catalog.components[comp.component] as {
          properties?: Record<string, { enum?: string[] }>;
        };
        const allowedKeys = new Set(['id', ...Object.keys(schema.properties ?? {})]);
        for (const key of Object.keys(comp)) {
          expect(allowedKeys.has(key)).toBe(true);
        }

        // Verify enum properties match catalog.json enum allow-lists
        for (const [propKey, propSchema] of Object.entries(schema.properties ?? {})) {
          if (Array.isArray(propSchema.enum) && comp[propKey] !== undefined) {
            expect(propSchema.enum).toContain(comp[propKey]);
          }
        }
      }
      expect(componentIds.has('root')).toBe(true);

      expect(dataModelMsg.version).toBe(A2UI_PROTOCOL_VERSION);
      expect(dataModelMsg.updateDataModel.path).toBe('/');
      expect(typeof dataModelMsg.updateDataModel.value).toBe('object');
    }
  });

  it('compiles the External Contractor surface with tax ID @path binding, hour cap slider, alert, and NDA gate', () => {
    const [, componentsMsg, dataModelMsg] = compilePersonaSurface('contractor');
    const types = componentsMsg.updateComponents.components.map((c) => c.component);

    expect(types).toContain('AgInput');
    expect(types).toContain('AgSlider');
    expect(types).toContain('AgAlert');
    expect(types).toContain('AgCheckbox');

    const taxInput = componentsMsg.updateComponents.components.find((c) => c.name === 'taxId');
    expect(taxInput?.value).toEqual({ '@path': '/taxId' });
    expect(dataModelMsg.updateDataModel.value.weeklyHours).toBe(30);
  });

  it('compiles the Enterprise Vendor surface with AgCombobox sandbox scope, url webhook input, and SOC2 gate', () => {
    const [, componentsMsg, dataModelMsg] = compilePersonaSurface('vendor');
    const types = componentsMsg.updateComponents.components.map((c) => c.component);

    expect(types).toContain('AgCombobox');
    expect(types).toContain('AgInput');
    expect(types).toContain('AgCheckbox');

    const webhookInput = componentsMsg.updateComponents.components.find(
      (c) => c.name === 'webhookUrl'
    );
    expect(webhookInput?.type).toBe('url');
    expect(dataModelMsg.updateDataModel.value.sandboxScope).toBe('webhooks:read_write');
  });

  it('compiles the Ops Admin policy surface with target persona combobox, SLA slider, dual-approval toggle, and alert', () => {
    const [, componentsMsg, dataModelMsg] = compilePersonaSurface('ops-policy');
    const types = componentsMsg.updateComponents.components.map((c) => c.component);

    expect(types).toContain('AgCombobox');
    expect(types).toContain('AgSlider');
    expect(types).toContain('AgToggle');
    expect(types).toContain('AgInput');
    expect(types).toContain('AgAlert');
    expect(dataModelMsg.updateDataModel.value.slaHours).toBe(24);
  });

  it('dynamically adapts initial data models and injects a contextual AgAlert when customPrompt is provided', () => {
    const catalog = getCatalogGovernance();

    const [, fteComps, fteData] = compilePersonaSurface(
      'fte',
      'Onboard a Linux Staff Engineer with executive benefits'
    );
    expect(fteData.updateDataModel.value.hardwareOs).toBe('linux-ubuntu');
    expect(fteData.updateDataModel.value.benefitsTier).toBe('family-premier');
    expect(fteComps.updateComponents.components.some((c) => c.id === 'fte_prompt_alert')).toBe(true);

    const [, ctrComps, ctrData] = compilePersonaSurface(
      'contractor',
      '20h/wk security contractor with staging deploy access'
    );
    expect(ctrData.updateDataModel.value.weeklyHours).toBe(20);
    expect(ctrData.updateDataModel.value.accessScope).toBe('staging-deploy');
    expect(ctrComps.updateComponents.components.some((c) => c.id === 'contractor_prompt_alert')).toBe(
      true
    );

    const [, vndComps, vndData] = compilePersonaSurface(
      'vendor',
      'Onboard audit stream vendor partner'
    );
    expect(vndData.updateDataModel.value.sandboxScope).toBe('audit:stream');
    expect(vndComps.updateComponents.components.some((c) => c.id === 'vendor_prompt_alert')).toBe(
      true
    );

    const [, opsComps, opsData] = compilePersonaSurface(
      'ops-policy',
      'Configure strict 12h SLA for vendor cohorts'
    );
    expect(opsData.updateDataModel.value.slaHours).toBe(12);
    expect(opsData.updateDataModel.value.targetPersona).toBe('vendor');
    expect(opsComps.updateComponents.components.some((c) => c.id === 'ops_prompt_alert')).toBe(
      true
    );

    // Ensure every prompt-adapted component strictly conforms to catalog.json
    for (const msg of [fteComps, ctrComps, vndComps, opsComps]) {
      for (const comp of msg.updateComponents.components) {
        expect(isAllowedCatalogComponent(comp.component)).toBe(true);
        const schema = catalog.components[comp.component] as {
          properties?: Record<string, unknown>;
        };
        const allowedKeys = new Set(['id', ...Object.keys(schema.properties ?? {})]);
        for (const key of Object.keys(comp)) {
          expect(allowedKeys.has(key)).toBe(true);
        }
      }
    }
  });
});
