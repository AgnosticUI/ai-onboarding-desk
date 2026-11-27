import { describe, expect, it } from 'vitest';
import {
  PERSONA_LIST,
  isOnboardingPersonaId,
  validatePersonaSubmission,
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

});
