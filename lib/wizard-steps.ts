import type { A2uiWireMessage } from '@agnosticui/a2ui-react';
import type { OnboardingPersonaId, ValidatedWizardStep } from '@/lib/validation';

interface RawComponentDef {
  id: string;
  component: string;
  children?: string[];
  [key: string]: unknown;
}

const STEP_COMPONENT_IDS: Readonly<
  Record<OnboardingPersonaId, Readonly<Record<ValidatedWizardStep, readonly string[]>>>
> = Object.freeze({
  fte: Object.freeze({
    2: Object.freeze(['fte_full_name', 'fte_work_email']),
    3: Object.freeze([
      'fte_hardware_os',
      'fte_benefits_tier',
      'fte_github_toggle',
      'fte_slack_toggle',
    ]),
    4: Object.freeze(['fte_security_checkbox', 'fte_timeline', 'fte_submit_btn']),
  }),
  contractor: Object.freeze({
    2: Object.freeze([
      'contractor_name',
      'contractor_email',
      'contractor_entity_name',
      'contractor_tax_id',
    ]),
    3: Object.freeze(['contractor_weekly_hours', 'contractor_access_scope']),
    4: Object.freeze(['contractor_nda_checkbox', 'contractor_submit_btn']),
  }),
  vendor: Object.freeze({
    2: Object.freeze(['vendor_org_name', 'vendor_tech_email']),
    3: Object.freeze(['vendor_sandbox_scope', 'vendor_webhook_url']),
    4: Object.freeze(['vendor_soc2_checkbox', 'vendor_submit_btn']),
  }),
  'ops-policy': Object.freeze({
    2: Object.freeze(['ops_owner_email', 'ops_target_persona']),
    3: Object.freeze(['ops_sla_hours', 'ops_dual_approval', 'ops_policy_notes']),
    4: Object.freeze(['ops_submit_btn']),
  }),
});

export const STEP4_POLICY_PATH_BY_PERSONA: Readonly<
  Record<OnboardingPersonaId, string | null>
> = Object.freeze({
  fte: '/securityAccepted',
  contractor: '/ndaAccepted',
  vendor: '/soc2Attested',
  'ops-policy': null,
});

export function buildStepProjectedMessages(
  wireFrames: readonly A2uiWireMessage[],
  personaId: OnboardingPersonaId,
  step: ValidatedWizardStep,
  mergedDataModel?: Record<string, unknown>
): A2uiWireMessage[] {
  const allowedStepIds = new Set(STEP_COMPONENT_IDS[personaId][step]);
  const allPersonaStepIds = new Set([
    ...STEP_COMPONENT_IDS[personaId][2],
    ...STEP_COMPONENT_IDS[personaId][3],
    ...STEP_COMPONENT_IDS[personaId][4],
  ]);

  const surfaceUsesKnownSchema = wireFrames.some(
    (frame) =>
      'updateComponents' in frame &&
      Array.isArray(frame.updateComponents?.components) &&
      (frame.updateComponents.components as unknown as RawComponentDef[]).some(
        (c) => allPersonaStepIds.has(c.id)
      )
  );

  const projectedFrames: A2uiWireMessage[] = [];

  for (const frame of wireFrames) {
    if ('updateDataModel' in frame && frame.updateDataModel && mergedDataModel) {
      const existingValue =
        frame.updateDataModel.value &&
        typeof frame.updateDataModel.value === 'object'
          ? (frame.updateDataModel.value as Record<string, unknown>)
          : {};

      projectedFrames.push({
        ...frame,
        updateDataModel: {
          ...frame.updateDataModel,
          value: {
            ...existingValue,
            ...mergedDataModel,
          },
        },
      });
      continue;
    }

    if (!('updateComponents' in frame) || !frame.updateComponents) {
      projectedFrames.push(frame);
      continue;
    }

    const originalComponents = frame.updateComponents
      .components as unknown as RawComponentDef[];

    if (originalComponents.length === 0) {
      continue;
    }

    if (!surfaceUsesKnownSchema) {
      projectedFrames.push(frame);
      continue;
    }

    const projectedComponents: RawComponentDef[] = [];

    for (const comp of originalComponents) {
      if (comp.id === 'root' || comp.component === 'AgFieldset') {
        const filteredChildren = Array.isArray(comp.children)
          ? comp.children.filter(
              (childId) =>
                childId === 'root' ||
                childId.endsWith('_header') ||
                childId.endsWith('_prompt_note') ||
                childId.endsWith('_prompt_alert') ||
                childId.endsWith('_policy_alert') ||
                childId.endsWith('_governance_alert') ||
                childId.endsWith('_form_stack') ||
                childId.endsWith('_form_fieldset') ||
                allowedStepIds.has(childId)
            )
          : undefined;

        projectedComponents.push(
          filteredChildren ? { ...comp, children: filteredChildren } : comp
        );
        continue;
      }

      const isAlwaysVisibleChrome =
        comp.id.endsWith('_header') ||
        comp.id.endsWith('_prompt_note') ||
        comp.id.endsWith('_prompt_alert') ||
        comp.id.endsWith('_prompt_alert_text') ||
        comp.id.endsWith('_policy_alert') ||
        comp.id.endsWith('_policy_alert_text') ||
        comp.id.endsWith('_governance_alert') ||
        comp.id.endsWith('_governance_alert_text');

      if (isAlwaysVisibleChrome || allowedStepIds.has(comp.id)) {
        const policyPath =
          step === 4 ? STEP4_POLICY_PATH_BY_PERSONA[personaId] : null;
        if (
          step === 4 &&
          comp.component === 'AgButton' &&
          policyPath &&
          comp.disabled === undefined
        ) {
          projectedComponents.push({
            ...comp,
            disabled: {
              '@call': 'not',
              args: { value: { '@path': policyPath } },
            },
          });
        } else {
          projectedComponents.push(comp);
        }
      }
    }

    if (projectedComponents.length > 0) {
      projectedFrames.push({
        ...frame,
        updateComponents: {
          ...frame.updateComponents,
          components:
            projectedComponents as unknown as typeof frame.updateComponents.components,
        },
      });
    }
  }

  return projectedFrames;
}
