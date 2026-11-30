import type { A2uiComponentDef, PersonaSurfaceSpec } from '@/lib/surfaces/fte';

export function buildContractorSurfaceSpec(customPrompt?: string): PersonaSurfaceSpec {
  const prompt = customPrompt?.trim() ?? '';
  const hourMatch = prompt.match(/\b(\d{1,2})\s*(?:h(?:\/wk|ours?)?|hr)\b/i);
  const parsedHours = hourMatch ? Number(hourMatch[1]) : 30;
  const clampedHours = Math.max(5, Math.min(40, Math.round(parsedHours / 5) * 5));
  const weeklyHours = Number.isFinite(clampedHours) ? clampedHours : 30;

  const accessScope = /\bdeploy\b/i.test(prompt)
    ? 'staging-deploy'
    : /\bsandbox\b/i.test(prompt)
      ? 'sandbox-repo'
      : 'staging-readonly';

  const rootChildren = ['contractor_header', 'contractor_prompt_note'];
  const extraComponents: A2uiComponentDef[] = [];

  if (prompt) {
    rootChildren.push('contractor_prompt_alert');
    extraComponents.push(
      {
        id: 'contractor_prompt_alert',
        component: 'AgAlert',
        variant: 'info',
        borderedLeft: true,
        rounded: true,
        children: ['contractor_prompt_alert_text'],
      },
      {
        id: 'contractor_prompt_alert_text',
        component: 'AgText',
        text: `Tailored for prompt: configured ${weeklyHours}h/wk cap and ${accessScope} scope.`,
        el: 'span',
      }
    );
  } else {
    rootChildren.push('contractor_policy_alert');
    extraComponents.push(
      {
        id: 'contractor_policy_alert',
        component: 'AgAlert',
        variant: 'info',
        borderedLeft: true,
        rounded: true,
        children: ['contractor_policy_alert_text'],
      },
      {
        id: 'contractor_policy_alert_text',
        component: 'AgText',
        text: 'Time-boxed least-privilege credentials expire automatically at contract end.',
        el: 'span',
      }
    );
  }

  rootChildren.push('contractor_form_fieldset', 'contractor_submit_btn');

  return {
    surfaceId: 'onboarding_contractor_surface',
    initialDataModel: {
      contractorName: '',
      contactEmail: '',
      entityName: '',
      taxId: '',
      weeklyHours,
      accessScope,
      ndaAccepted: false,
    },
    components: [
      {
        id: 'root',
        component: 'AgCard',
        shadow: true,
        stacked: true,
        children: rootChildren,
      },
      {
        id: 'contractor_header',
        component: 'AgText',
        text: 'External Contractor · Compliance & Access Onboarding',
        el: 'h2',
      },
      {
        id: 'contractor_prompt_note',
        component: 'AgText',
        text:
          prompt ||
          'Verify W-9 / EIN entity details, weekly billing cap, and time-boxed environment access.',
        el: 'p',
      },
      ...extraComponents,
      {
        id: 'contractor_form_fieldset',
        component: 'AgFieldset',
        legend: 'Entity & Access Scope',
        children: [
          'contractor_name',
          'contractor_email',
          'contractor_entity_name',
          'contractor_tax_id',
          'contractor_weekly_hours',
          'contractor_access_scope',
          'contractor_nda_checkbox',
        ],
      },
      {
        id: 'contractor_name',
        component: 'AgInput',
        label: 'Contractor Full Name',
        name: 'contractorName',
        placeholder: 'Grace Hopper',
        rounded: true,
        required: true,
        value: { '@path': '/contractorName' },
      },
      {
        id: 'contractor_email',
        component: 'AgInput',
        label: 'Contact Email',
        name: 'contactEmail',
        type: 'email',
        placeholder: 'grace@compiler.dev',
        rounded: true,
        required: true,
        value: { '@path': '/contactEmail' },
      },
      {
        id: 'contractor_entity_name',
        component: 'AgInput',
        label: 'Legal Tax Entity / LLC Name',
        name: 'entityName',
        placeholder: 'Compiler Systems LLC',
        rounded: true,
        required: true,
        value: { '@path': '/entityName' },
      },
      {
        id: 'contractor_tax_id',
        component: 'AgInput',
        label: 'EIN or SSN (XX-XXXXXXX or XXX-XX-XXXX)',
        name: 'taxId',
        placeholder: '12-3456789',
        helpText: 'Format: XX-XXXXXXX (EIN) or XXX-XX-XXXX (SSN)',
        rounded: true,
        required: true,
        value: { '@path': '/taxId' },
      },
      {
        id: 'contractor_weekly_hours',
        component: 'AgSlider',
        label: 'Weekly Hour Cap (5–40 hrs)',
        name: 'weeklyHours',
        min: 5,
        max: 40,
        step: 5,
        showTooltip: true,
        value: { '@path': '/weeklyHours' },
      },
      {
        id: 'contractor_access_scope',
        component: 'AgCombobox',
        label: 'Least-Privilege Access Scope',
        value: { '@path': '/accessScope' },
        options: [
          { label: 'Staging Read-Only (Default)', value: 'staging-readonly' },
          { label: 'Staging Deploy + Logs', value: 'staging-deploy' },
          { label: 'Isolated Sandbox Repo Only', value: 'sandbox-repo' },
        ],
      },
      {
        id: 'contractor_nda_checkbox',
        component: 'AgCheckbox',
        labelText: 'I accept the Mutual NDA and Proprietary Inventions Agreement',
        name: 'ndaAccepted',
        required: true,
        checked: { '@path': '/ndaAccepted' },
      },
      {
        id: 'contractor_submit_btn',
        component: 'AgButton',
        label: 'Submit Contractor Onboarding',
        variant: 'primary',
        shape: 'rounded',
        disabled: {
          '@call': 'not',
          args: { value: { '@path': '/ndaAccepted' } },
        },
        action: {
          event: {
            name: 'submit_onboarding',
            context: { personaId: 'contractor' },
          },
        },
      },
    ],
  };
}
