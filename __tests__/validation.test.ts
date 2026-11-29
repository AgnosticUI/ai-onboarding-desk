import { describe, expect, it } from 'vitest';
import {
  PERSONA_LIST,
  SCENARIO_PRESETS,
  buildSampleDataModel,
  detectPersonaFromPrompt,
  isOnboardingPersonaId,
  validatePersonaSubmission,
  validateWizardStep,
} from '@/lib/validation';


describe('lib/validation', () => {
  it('defines all 4 target personas', () => {
    expect(PERSONA_LIST).toHaveLength(4);
  });

  it('narrows valid persona IDs and rejects unknown values', () => {
    expect(isOnboardingPersonaId('fte')).toBe(true);
    expect(isOnboardingPersonaId('contractor')).toBe(true);
    expect(isOnboardingPersonaId('vendor')).toBe(true);
    expect(isOnboardingPersonaId('ops-policy')).toBe(true);
    expect(isOnboardingPersonaId('guest')).toBe(false);
    expect(isOnboardingPersonaId(null)).toBe(false);
  });

  it('resolves persona intent from natural-language prompts and preserves fallback when ambiguous', () => {
    expect(detectPersonaFromPrompt('Onboard a Linux Staff Engineer with GitHub and Slack', 'vendor')).toBe(
      'fte'
    );
    expect(detectPersonaFromPrompt('Set up a 20h/wk security contractor with W-9 and NDA', 'fte')).toBe(
      'contractor'
    );
    expect(detectPersonaFromPrompt('Onboard a SOC2 webhook vendor partner for sandbox API', 'fte')).toBe(
      'vendor'
    );
    expect(
      detectPersonaFromPrompt('Configure strict 12h dual-approval ops policy SLA rules', 'fte')
    ).toBe('ops-policy');

    expect(detectPersonaFromPrompt('   ', 'vendor')).toBe('vendor');
    expect(detectPersonaFromPrompt('Generate onboarding surface for Monday', 'contractor')).toBe(
      'contractor'
    );
  });

  it('defines 4 one-click scenario presets mapped across all 4 personas', () => {
    expect(SCENARIO_PRESETS).toHaveLength(4);
    const personaIds = SCENARIO_PRESETS.map((preset) => preset.personaId);
    expect(new Set(personaIds)).toEqual(new Set(['fte', 'contractor', 'vendor', 'ops-policy']));

    for (const preset of SCENARIO_PRESETS) {
      expect(preset.id.length).toBeGreaterThan(0);
      expect(preset.label.length).toBeGreaterThan(0);
      expect(detectPersonaFromPrompt(preset.prompt, 'fte')).toBe(preset.personaId);
    }
  });

  it('builds valid sample data models that pass validatePersonaSubmission for every persona', () => {
    for (const persona of PERSONA_LIST) {
      const sample = buildSampleDataModel(persona.id);
      const result = validatePersonaSubmission(persona.id, sample);
      expect(result.ok).toBe(true);
    }
  });

  it('validates FTE submissions and rejects missing security gate or invalid email', () => {
    const valid = validatePersonaSubmission('fte', {
      fullName: 'Ada Lovelace',
      workEmail: 'Ada@Acme.io',
      hardwareOs: 'macos-arm64',
      benefitsTier: 'standard-plus',
      provisionGithub: true,
      provisionSlack: true,
      securityAccepted: true,
    });

    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.applicantEmail).toBe('ada@acme.io');
    }

    const invalid = validatePersonaSubmission('fte', {
      fullName: 'A',
      workEmail: 'not-an-email',
      hardwareOs: '',
      benefitsTier: '',
      securityAccepted: false,
    });

    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.issues.map((i) => i.field)).toEqual([
        'fullName',
        'workEmail',
        'hardwareOs',
        'benefitsTier',
        'securityAccepted',
      ]);
    }
  });

  it('enforces EIN/SSN regex pattern, 5-40 hour cap, and NDA for external contractors', () => {
    const valid = validatePersonaSubmission('contractor', {
      contractorName: 'Grace Hopper',
      contactEmail: 'grace@compiler.dev',
      entityName: 'Compiler Systems LLC',
      taxId: '12-3456789',
      weeklyHours: 30,
      ndaAccepted: true,
    });
    expect(valid.ok).toBe(true);

    const invalid = validatePersonaSubmission('contractor', {
      contractorName: 'G',
      contactEmail: 'bad-email',
      entityName: '',
      taxId: 'INVALID-TAX',
      weeklyHours: 60,
      ndaAccepted: false,
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.issues.map((i) => i.field)).toEqual([
        'contractorName',
        'contactEmail',
        'entityName',
        'taxId',
        'weeklyHours',
        'ndaAccepted',
      ]);
    }
  });

  it('enforces organization, contact email, sandbox scope, HTTPS webhook, and SOC2 for vendors', () => {
    const valid = validatePersonaSubmission('vendor', {
      organizationName: 'Acme Telemetry Inc.',
      technicalContactEmail: 'secops@acmetelemetry.com',
      sandboxScope: 'webhooks:read_write',
      webhookUrl: 'https://acmetelemetry.com',
      soc2Attested: true,
    });
    expect(valid.ok).toBe(true);

    const invalid = validatePersonaSubmission('vendor', {
      organizationName: 'A',
      technicalContactEmail: 'bad-email',
      sandboxScope: '',
      webhookUrl: 'http://example.com',
      soc2Attested: false,
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.issues.map((i) => i.field)).toEqual([
        'organizationName',
        'technicalContactEmail',
        'sandboxScope',
        'webhookUrl',
        'soc2Attested',
      ]);
    }
    expect(validatePersonaSubmission('unknown', {}).ok).toBe(false);
  });

  it('validates Ops Admin policy configurations and rejects out-of-range SLA or short notes', () => {
    const valid = validatePersonaSubmission('ops-policy', {
      policyOwnerEmail: 'ops@acme.io',
      targetPersona: 'contractor',
      slaHours: 24,
      requireDualApproval: true,
      policyNotes: 'Require security review above 25 weekly hours.',
    });
    expect(valid.ok).toBe(true);

    const invalid = validatePersonaSubmission('ops-policy', {
      policyOwnerEmail: 'invalid-email',
      targetPersona: '',
      slaHours: 96,
      policyNotes: 'short',
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.issues.map((i) => i.field)).toEqual([
        'policyOwnerEmail',
        'targetPersona',
        'slaHours',
        'policyNotes',
      ]);
    }
  });

  it('validates step-scoped wizard fields without flagging later steps', () => {
    // FTE: valid Step 2 passes even when Step 3 and Step 4 fields are still empty
    expect(
      validateWizardStep(2, 'fte', {
        fullName: 'Ada Lovelace',
        workEmail: 'ada@acme.io',
      })
    ).toEqual({ ok: true });

    // FTE: invalid Step 2 flags only Step 2 fields
    const fteStep2Invalid = validateWizardStep(2, 'fte', {
      fullName: 'A',
      workEmail: 'not-an-email',
    });
    expect(fteStep2Invalid.ok).toBe(false);
    if (!fteStep2Invalid.ok) {
      expect(fteStep2Invalid.issues.map((i) => i.field)).toEqual(['fullName', 'workEmail']);
    }

    // FTE: valid Step 3 passes even when Step 4 securityAccepted is false
    expect(
      validateWizardStep(3, 'fte', {
        hardwareOs: 'macos-arm64',
        benefitsTier: 'standard-plus',
        securityAccepted: false,
      })
    ).toEqual({ ok: true });

    // FTE: Step 4 blocks when securityAccepted is false and passes when true
    const fteStep4Invalid = validateWizardStep(4, 'fte', {
      securityAccepted: false,
    });
    expect(fteStep4Invalid.ok).toBe(false);
    if (!fteStep4Invalid.ok) {
      expect(fteStep4Invalid.issues.map((i) => i.field)).toEqual(['securityAccepted']);
    }
    expect(validateWizardStep(4, 'fte', { securityAccepted: true })).toEqual({ ok: true });

    // Contractor: Step 2 checks identity/taxId, Step 3 checks weeklyHours/accessScope, Step 4 checks ndaAccepted
    expect(
      validateWizardStep(2, 'contractor', {
        contractorName: 'Grace Hopper',
        contactEmail: 'grace@compiler.dev',
        entityName: 'Compiler Systems LLC',
        taxId: '12-3456789',
      })
    ).toEqual({ ok: true });

    const contractorStep3Invalid = validateWizardStep(3, 'contractor', {
      weeklyHours: 60,
    });
    expect(contractorStep3Invalid.ok).toBe(false);
    if (!contractorStep3Invalid.ok) {
      expect(contractorStep3Invalid.issues.map((i) => i.field)).toEqual(['weeklyHours']);
    }

    expect(validateWizardStep(4, 'contractor', { ndaAccepted: false }).ok).toBe(false);
    expect(validateWizardStep(4, 'contractor', { ndaAccepted: true }).ok).toBe(true);

    // Vendor: Step 2 checks org/email, Step 3 checks sandboxScope/webhookUrl, Step 4 checks soc2Attested
    expect(
      validateWizardStep(2, 'vendor', {
        organizationName: 'Acme Telemetry Inc.',
        technicalContactEmail: 'secops@acmetelemetry.com',
      })
    ).toEqual({ ok: true });

    const vendorStep3Invalid = validateWizardStep(3, 'vendor', {
      sandboxScope: '',
      webhookUrl: 'http://example.com',
    });
    expect(vendorStep3Invalid.ok).toBe(false);
    if (!vendorStep3Invalid.ok) {
      expect(vendorStep3Invalid.issues.map((i) => i.field)).toEqual(['sandboxScope', 'webhookUrl']);
    }

    expect(validateWizardStep(4, 'vendor', { soc2Attested: false }).ok).toBe(false);
    expect(validateWizardStep(4, 'vendor', { soc2Attested: true }).ok).toBe(true);

    // Ops Policy: Step 2 checks owner/target, Step 3 checks slaHours/policyNotes, Step 4 always passes
    expect(
      validateWizardStep(2, 'ops-policy', {
        policyOwnerEmail: 'ops@acme.io',
        targetPersona: 'contractor',
      })
    ).toEqual({ ok: true });

    const opsStep3Invalid = validateWizardStep(3, 'ops-policy', {
      slaHours: 96,
      policyNotes: 'short',
    });
    expect(opsStep3Invalid.ok).toBe(false);
    if (!opsStep3Invalid.ok) {
      expect(opsStep3Invalid.issues.map((i) => i.field)).toEqual(['slaHours', 'policyNotes']);
    }

    expect(validateWizardStep(4, 'ops-policy', {})).toEqual({ ok: true });
  });

});
