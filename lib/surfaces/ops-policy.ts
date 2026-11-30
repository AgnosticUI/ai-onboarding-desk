import type { A2uiComponentDef, PersonaSurfaceSpec } from '@/lib/surfaces/fte';

export function buildOpsPolicySurfaceSpec(customPrompt?: string): PersonaSurfaceSpec {
  const prompt = customPrompt?.trim() ?? '';
  const slaMatch = prompt.match(/\b(\d{1,2})\s*(?:h(?:ours?)?|hr)\b/i);
  const parsedSla = slaMatch ? Number(slaMatch[1]) : 24;
  const slaHours = Number.isFinite(parsedSla)
    ? Math.max(1, Math.min(72, parsedSla))
    : 24;

  const targetPersona = /\bvendor\b/i.test(prompt)
    ? 'vendor'
    : /\b(fte|full[\s-]time|employee)\b/i.test(prompt)
      ? 'fte'
      : /\b(ops(?:[\s-]admin|[\s-]policy)?|hiring\s+manager|admin)\b/i.test(prompt)
        ? 'ops-policy'
        : 'contractor';

  const requireDualApproval = !/\bsingle[\s-]approval\b/i.test(prompt);

  const rootChildren = ['ops_header', 'ops_prompt_note'];
  const extraComponents: A2uiComponentDef[] = [];

  if (prompt) {
    rootChildren.push('ops_prompt_alert');
    extraComponents.push(
      {
        id: 'ops_prompt_alert',
        component: 'AgAlert',
        variant: 'info',
        borderedLeft: true,
        rounded: true,
        children: ['ops_prompt_alert_text'],
      },
      {
        id: 'ops_prompt_alert_text',
        component: 'AgText',
        text: `Tailored for prompt: ${slaHours}h SLA window targeting ${targetPersona} cohorts.`,
        el: 'span',
      }
    );
  } else {
    rootChildren.push('ops_governance_alert');
    extraComponents.push(
      {
        id: 'ops_governance_alert',
        component: 'AgAlert',
        variant: 'warning',
        borderedLeft: true,
        rounded: true,
        children: ['ops_governance_alert_text'],
      },
      {
        id: 'ops_governance_alert_text',
        component: 'AgText',
        text: 'Changes apply immediately to newly generated onboarding surfaces.',
        el: 'span',
      }
    );
  }

  rootChildren.push('ops_form_fieldset', 'ops_submit_btn');

  return {
    surfaceId: 'onboarding_ops_policy_surface',
    initialDataModel: {
      policyOwnerEmail: '',
      targetPersona,
      slaHours,
      requireDualApproval,
      policyNotes: '',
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
        id: 'ops_header',
        component: 'AgText',
        text: 'Hiring Manager / Ops Admin · Policy Guardrails',
        el: 'h2',
      },
      {
        id: 'ops_prompt_note',
        component: 'AgText',
        text:
          prompt ||
          'Configure approval SLA thresholds and mandatory compliance gates for onboarding cohorts.',
        el: 'p',
      },
      ...extraComponents,
      {
        id: 'ops_form_fieldset',
        component: 'AgFieldset',
        legend: 'SLA & Approval Controls',
        children: [
          'ops_owner_email',
          'ops_target_persona',
          'ops_sla_hours',
          'ops_dual_approval',
          'ops_policy_notes',
        ],
      },
      {
        id: 'ops_owner_email',
        component: 'AgInput',
        label: 'Ops Admin Approver Email',
        name: 'policyOwnerEmail',
        type: 'email',
        placeholder: 'ops@acme.io',
        rounded: true,
        required: true,
        value: { '@path': '/policyOwnerEmail' },
      },
      {
        id: 'ops_target_persona',
        component: 'AgCombobox',
        label: 'Target Onboarding Persona',
        required: true,
        value: { '@path': '/targetPersona' },
        options: [
          { label: 'Full-Time Employee (FTE)', value: 'fte' },
          { label: 'External Contractor', value: 'contractor' },
          { label: 'Enterprise Vendor / Partner', value: 'vendor' },
          { label: 'Hiring Manager / Ops Admin', value: 'ops-policy' },
        ],
      },
      {
        id: 'ops_sla_hours',
        component: 'AgSlider',
        label: 'Approval SLA Window (1–72 hrs)',
        name: 'slaHours',
        min: 1,
        max: 72,
        step: 1,
        showTooltip: true,
        value: { '@path': '/slaHours' },
      },
      {
        id: 'ops_dual_approval',
        component: 'AgToggle',
        label: 'Require Security + Hiring Manager Dual Sign-Off',
        name: 'requireDualApproval',
        checked: { '@path': '/requireDualApproval' },
      },
      {
        id: 'ops_policy_notes',
        component: 'AgInput',
        label: 'Policy Rule Description',
        name: 'policyNotes',
        placeholder: 'Require security review above 25 weekly hours.',
        rounded: true,
        required: true,
        value: { '@path': '/policyNotes' },
      },
      {
        id: 'ops_submit_btn',
        component: 'AgButton',
        label: 'Publish Policy Guardrail',
        variant: 'primary',
        shape: 'rounded',
        action: {
          event: {
            name: 'submit_onboarding',
            context: { personaId: 'ops-policy' },
          },
        },
      },
    ],
  };
}
