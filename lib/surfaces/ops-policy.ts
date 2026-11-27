import type { PersonaSurfaceSpec } from '@/lib/surfaces/fte';

export function buildOpsPolicySurfaceSpec(customPrompt?: string): PersonaSurfaceSpec {
  return {
    surfaceId: 'onboarding_ops_policy_surface',
    initialDataModel: {
      policyOwnerEmail: '',
      targetPersona: 'contractor',
      slaHours: 24,
      requireDualApproval: true,
      policyNotes: '',
    },
    components: [
      {
        id: 'root',
        component: 'AgCard',
        variant: 'bordered',
        children: [
          'ops_header',
          'ops_prompt_note',
          'ops_governance_alert',
          'ops_form_fieldset',
          'ops_submit_btn',
        ],
      },
      {
        id: 'ops_header',
        component: 'AgText',
        text: 'Hiring Manager / Ops Admin · Policy Guardrails',
        variant: 'h2',
      },
      {
        id: 'ops_prompt_note',
        component: 'AgText',
        text:
          customPrompt?.trim() ||
          'Configure approval SLA thresholds and mandatory compliance gates for onboarding cohorts.',
        variant: 'caption',
      },
      {
        id: 'ops_governance_alert',
        component: 'AgAlert',
        variant: 'warning',
        text: 'Policy updates take effect immediately for all newly generated onboarding surfaces.',
      },
      {
        id: 'ops_form_fieldset',
        component: 'AgFieldset',
        legend: 'Cohort SLA & Approval Controls',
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
        required: true,
        value: { path: '/policyOwnerEmail' },
      },
      {
        id: 'ops_target_persona',
        component: 'AgSelect',
        label: 'Target Onboarding Persona',
        name: 'targetPersona',
        required: true,
        value: { path: '/targetPersona' },
        options: [
          { label: 'Full-Time Employee (FTE)', value: 'fte' },
          { label: 'External Contractor', value: 'contractor' },
          { label: 'Enterprise Vendor / Partner', value: 'vendor' },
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
        value: { path: '/slaHours' },
      },
      {
        id: 'ops_dual_approval',
        component: 'AgToggle',
        label: 'Require Security + Hiring Manager Dual Sign-Off',
        name: 'requireDualApproval',
        checked: { path: '/requireDualApproval' },
      },
      {
        id: 'ops_policy_notes',
        component: 'AgInput',
        label: 'Policy Rule Description',
        name: 'policyNotes',
        placeholder: 'Require security review above 25 weekly hours.',
        required: true,
        minlength: 6,
        value: { path: '/policyNotes' },
      },
      {
        id: 'ops_submit_btn',
        component: 'AgButton',
        label: 'Publish Policy Guardrail',
        variant: 'primary',
        action: {
          name: 'submit_onboarding',
          context: [{ key: 'personaId', value: 'ops-policy' }],
        },
      },
    ],
  };
}
