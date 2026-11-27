import { describe, expect, it } from 'vitest';
import { getCatalogGovernance, isAllowedCatalogComponent } from '@/lib/catalog';
import { A2UI_PROTOCOL_VERSION, compilePersonaSurface } from '@/lib/compiler';
import { PERSONA_LIST } from '@/lib/validation';

describe('lib/compiler A2UI v1.0 wire generator', () => {
  it('emits valid A2UI v1.0 messages with governed catalog components and UAX #31 IDs for all 4 personas', () => {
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
      }
      expect(componentIds.has('root')).toBe(true);

      expect(dataModelMsg.version).toBe(A2UI_PROTOCOL_VERSION);
      expect(dataModelMsg.updateDataModel.path).toBe('/');
      expect(typeof dataModelMsg.updateDataModel.value).toBe('object');
    }
  });

  it('compiles the External Contractor surface with tax ID pattern, hour cap slider, alert, and NDA gate', () => {
    const [, componentsMsg, dataModelMsg] = compilePersonaSurface('contractor');
    const types = componentsMsg.updateComponents.components.map((c) => c.component);

    expect(types).toContain('AgInput');
    expect(types).toContain('AgSlider');
    expect(types).toContain('AgAlert');
    expect(types).toContain('AgCheckbox');

    const taxInput = componentsMsg.updateComponents.components.find((c) => c.name === 'taxId');
    expect(taxInput?.pattern).toBe('^(\\d{2}-\\d{7}|\\d{3}-\\d{2}-\\d{4})$');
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

  it('compiles the Ops Admin policy surface with target persona select, SLA slider, dual-approval toggle, and alert', () => {
    const [, componentsMsg, dataModelMsg] = compilePersonaSurface('ops-policy');
    const types = componentsMsg.updateComponents.components.map((c) => c.component);

    expect(types).toContain('AgSelect');
    expect(types).toContain('AgSlider');
    expect(types).toContain('AgToggle');
    expect(types).toContain('AgInput');
    expect(types).toContain('AgAlert');
    expect(dataModelMsg.updateDataModel.value.slaHours).toBe(24);
  });
});
