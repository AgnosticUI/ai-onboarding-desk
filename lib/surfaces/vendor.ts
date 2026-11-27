import type { PersonaSurfaceSpec } from '@/lib/surfaces/fte';

export function buildVendorSurfaceSpec(customPrompt?: string): PersonaSurfaceSpec {
  return {
    surfaceId: 'onboarding_vendor_surface',
    initialDataModel: {
      organizationName: '',
      technicalContactEmail: '',
      sandboxScope: 'webhooks:read_write',
      webhookUrl: '',
      soc2Attested: false,
    },
    components: [
      {
        id: 'root',
        component: 'AgCard',
        shadow: true,
        stacked: true,
        children: [
          'vendor_header',
          'vendor_prompt_note',
          'vendor_form_fieldset',
          'vendor_submit_btn',
        ],
      },
      {
        id: 'vendor_header',
        component: 'AgText',
        text: 'Enterprise Vendor / Partner · Sandbox Integration',
        el: 'h2',
      },
      {
        id: 'vendor_prompt_note',
        component: 'AgText',
        text:
          customPrompt?.trim() ||
          'Complete SOC2 Type II attestation, API sandbox scope selection, and HTTPS webhook registration.',
        el: 'p',
      },
      {
        id: 'vendor_form_fieldset',
        component: 'AgFieldset',
        legend: 'Security Attestation & API Sandbox',
        children: [
          'vendor_org_name',
          'vendor_tech_email',
          'vendor_sandbox_scope',
          'vendor_webhook_url',
          'vendor_soc2_checkbox',
        ],
      },
      {
        id: 'vendor_org_name',
        component: 'AgInput',
        label: 'Vendor Organization Name',
        name: 'organizationName',
        placeholder: 'Acme Telemetry Inc.',
        rounded: true,
        required: true,
        value: { '@path': '/organizationName' },
      },
      {
        id: 'vendor_tech_email',
        component: 'AgInput',
        label: 'Technical Security Contact Email',
        name: 'technicalContactEmail',
        type: 'email',
        placeholder: 'secops@acmetelemetry.com',
        rounded: true,
        required: true,
        value: { '@path': '/technicalContactEmail' },
      },
      {
        id: 'vendor_sandbox_scope',
        component: 'AgCombobox',
        label: 'API Sandbox Scope',
        required: true,
        value: { '@path': '/sandboxScope' },
        options: [
          { label: 'Webhooks Read & Write (webhooks:read_write)', value: 'webhooks:read_write' },
          { label: 'Directory Sync Read-Only (directory:read)', value: 'directory:read' },
          { label: 'Audit Events Stream (audit:stream)', value: 'audit:stream' },
        ],
      },
      {
        id: 'vendor_webhook_url',
        component: 'AgInput',
        label: 'HTTPS Webhook Callback URL',
        name: 'webhookUrl',
        type: 'url',
        placeholder: ['https', '://hooks.partner.example/a2ui'].join(''),
        rounded: true,
        required: true,
        value: { '@path': '/webhookUrl' },
      },
      {
        id: 'vendor_soc2_checkbox',
        component: 'AgCheckbox',
        labelText: 'We attest active SOC2 Type II or ISO 27001 certification',
        name: 'soc2Attested',
        required: true,
        checked: { '@path': '/soc2Attested' },
      },
      {
        id: 'vendor_submit_btn',
        component: 'AgButton',
        label: 'Issue Sandbox Credentials',
        variant: 'primary',
        shape: 'rounded',
        action: {
          event: {
            name: 'submit_onboarding',
            context: { personaId: 'vendor' },
          },
        },
      },
    ],
  };
}
