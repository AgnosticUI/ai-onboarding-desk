import { describe, expect, it } from 'vitest';
import {
  compilePersonaSurface,
  type UpdateComponentsMessage,
  type UpdateDataModelMessage,
} from '@/lib/compiler';
import { PERSONA_LIST } from '@/lib/validation';
import { buildStepProjectedMessages } from '@/lib/wizard-steps';

describe('lib/wizard-steps', () => {
  it('projects only step-specific controls across steps 2, 3, and 4 for every persona', () => {
    for (const persona of PERSONA_LIST) {
      const baseMessages = compilePersonaSurface(persona.id);

      const step2 = buildStepProjectedMessages(baseMessages, persona.id, 2);
      const step3 = buildStepProjectedMessages(baseMessages, persona.id, 3);
      const step4 = buildStepProjectedMessages(baseMessages, persona.id, 4);

      const step2Update = step2.find(
        (m): m is UpdateComponentsMessage => 'updateComponents' in m
      );
      const step3Update = step3.find(
        (m): m is UpdateComponentsMessage => 'updateComponents' in m
      );
      const step4Update = step4.find(
        (m): m is UpdateComponentsMessage => 'updateComponents' in m
      );

      expect(step2Update).toBeDefined();
      expect(step3Update).toBeDefined();
      expect(step4Update).toBeDefined();

      const step2Ids = new Set(
        step2Update!.updateComponents.components.map((c) => c.id)
      );
      const step3Ids = new Set(
        step3Update!.updateComponents.components.map((c) => c.id)
      );
      const step4Ids = new Set(
        step4Update!.updateComponents.components.map((c) => c.id)
      );

      const submitId = `${persona.id === 'ops-policy' ? 'ops' : persona.id}_submit_btn`;
      expect(step2Ids.has(submitId)).toBe(false);
      expect(step3Ids.has(submitId)).toBe(false);
      expect(step4Ids.has(submitId)).toBe(true);
    }
  });

  it('merges accumulated client data into updateDataModel without losing initial defaults', () => {
    const baseMessages = compilePersonaSurface('fte');
    const projected = buildStepProjectedMessages(baseMessages, 'fte', 3, {
      fullName: 'Ada Lovelace',
      workEmail: 'ada@acme.io',
    });

    const dataFrame = projected.find(
      (m): m is UpdateDataModelMessage => 'updateDataModel' in m
    );
    expect(dataFrame).toBeDefined();
    expect(dataFrame!.updateDataModel.value).toMatchObject({
      fullName: 'Ada Lovelace',
      workEmail: 'ada@acme.io',
      hardwareOs: 'macos-arm64',
    });
  });

  it('binds disabled via @call "not" on Step 4 submit buttons for personas with obligatory policy checkboxes', () => {
    const expectations: Array<{
      personaId: 'fte' | 'contractor' | 'vendor' | 'ops-policy';
      expectedPath: string | null;
    }> = [
      { personaId: 'fte', expectedPath: '/securityAccepted' },
      { personaId: 'contractor', expectedPath: '/ndaAccepted' },
      { personaId: 'vendor', expectedPath: '/soc2Attested' },
      { personaId: 'ops-policy', expectedPath: null },
    ];

    for (const { personaId, expectedPath } of expectations) {
      const baseMessages = compilePersonaSurface(personaId);
      const step4 = buildStepProjectedMessages(baseMessages, personaId, 4);
      const updateMsg = step4.find(
        (m): m is UpdateComponentsMessage => 'updateComponents' in m
      );
      const submitBtn = updateMsg?.updateComponents.components.find(
        (c) => c.component === 'AgButton'
      );

      expect(submitBtn).toBeDefined();
      if (expectedPath) {
        expect(submitBtn?.disabled).toEqual({
          '@call': 'not',
          args: { value: { '@path': expectedPath } },
        });
      } else {
        expect(submitBtn?.disabled).toBeUndefined();
      }
    }
  });
});
