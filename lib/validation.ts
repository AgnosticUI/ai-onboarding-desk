export type OnboardingPersonaId = 'fte' | 'contractor' | 'vendor' | 'ops-policy';

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface PersonaMetadata {
  readonly id: OnboardingPersonaId;
  readonly label: string;
  readonly shortLabel: string;
  readonly summary: string;
  readonly defaultPrompt: string;
  readonly keyComponents: readonly string[];
}

export interface ScenarioPreset {
  readonly id: string;
  readonly label: string;
  readonly personaId: OnboardingPersonaId;
  readonly prompt: string;
  readonly prefilledSummary: string;
  readonly remainingSummary: string;
}

export const SCENARIO_PRESETS: readonly ScenarioPreset[] = Object.freeze([
  Object.freeze({
    id: 'preset-fte-linux',
    label: 'Linux Staff Engineer + GitHub/Slack',
    personaId: 'fte',
    prompt:
      'Onboard a Full-Time Linux Staff Engineer starting Monday with Ubuntu workstation, GitHub, and Slack.',
    prefilledSummary: 'Workstation OS (Ubuntu Linux), GitHub & Slack provisioning toggles',
    remainingSummary: 'Full Name, Corporate Email, Benefits Tier, and Security Policy checkbox',
  }),
  Object.freeze({
    id: 'preset-contractor-w9',
    label: '20h/wk Security Contractor (W-9)',
    personaId: 'contractor',
    prompt:
      'Generate external contractor onboarding with W-9 tax ID validation, 20h/wk hour cap, and NDA gate.',
    prefilledSummary: 'Weekly Hour Cap (20 hrs/wk) and Least-Privilege Access Scope',
    remainingSummary: 'Contractor Name, Contact Email, Entity/LLC Name, W-9/EIN Tax ID, and NDA checkbox',
  }),
  Object.freeze({
    id: 'preset-vendor-soc2',
    label: 'SOC2 Webhook Vendor Partner',
    personaId: 'vendor',
    prompt:
      'Onboard an enterprise SOC2 vendor partner with API sandbox scope and HTTPS webhook callback URL.',
    prefilledSummary: 'API Sandbox Scope for webhook integration',
    remainingSummary: 'Organization Name, Technical Contact Email, HTTPS Webhook URL, and SOC2 attestation',
  }),
  Object.freeze({
    id: 'preset-ops-12h',
    label: 'Strict 12h Dual-Approval Ops Policy',
    personaId: 'ops-policy',
    prompt:
      'Configure a strict 12h dual-approval Ops Admin SLA policy guardrail for contractor cohorts.',
    prefilledSummary: 'Target Cohort (Contractor), Approval SLA (12h), and Dual-Approval Guardrail toggle',
    remainingSummary: 'Ops Admin Email and Policy Rule Notes',
  }),
]);

export const PERSONA_METADATA: Readonly<Record<OnboardingPersonaId, PersonaMetadata>> =
  Object.freeze({
    fte: Object.freeze({
      id: 'fte',
      label: 'Full-Time Employee (FTE)',
      shortLabel: 'FTE',
      summary:
        'Workstation & OS selection, payroll/benefits tier, Slack/GitHub provisioning, security attestation, and Week-1 schedule.',
      defaultPrompt:
        'Generate Day-1 onboarding for a Full-Time Senior Software Engineer starting Monday.',
      keyComponents: ['AgRadio', 'AgSelect', 'AgToggle', 'AgCheckbox', 'AgTimeline'],
    }),
    contractor: Object.freeze({
      id: 'contractor',
      label: 'External Contractor',
      shortLabel: 'Contractor',
      summary:
        'Tax entity & EIN/W-9 validation, weekly hour cap slider, NDA acknowledgment, and time-boxed least-privilege access.',
      defaultPrompt:
        'Generate contractor onboarding with W-9 tax ID validation, 30-hour weekly cap, and scoped staging access.',
      keyComponents: ['AgInput', 'AgSlider', 'AgAlert', 'AgCheckbox'],
    }),
    vendor: Object.freeze({
      id: 'vendor',
      label: 'Enterprise Vendor / Partner',
      shortLabel: 'Vendor',
      summary:
        'SOC2 Type II compliance gate, technical contact verification, API sandbox scope combobox, and HTTPS webhook URL.',
      defaultPrompt:
        'Generate enterprise vendor integration onboarding with SOC2 attestation and API sandbox webhook setup.',
      keyComponents: ['AgCombobox', 'AgCheckbox', 'AgInput', 'AgCard'],
    }),
    'ops-policy': Object.freeze({
      id: 'ops-policy',
      label: 'Hiring Manager / Ops Admin',
      shortLabel: 'Ops Admin',
      summary:
        'Configure persona onboarding policy rules, SLA approval thresholds, and automated provisioning guardrails.',
      defaultPrompt:
        'Generate an Ops Admin policy configuration surface for Day-1 onboarding SLAs and mandatory security gates.',
      keyComponents: ['AgSelect', 'AgSlider', 'AgToggle', 'AgInput', 'AgAlert'],
    }),
  });

export const PERSONA_LIST: readonly PersonaMetadata[] = Object.freeze([
  PERSONA_METADATA.fte,
  PERSONA_METADATA.contractor,
  PERSONA_METADATA.vendor,
  PERSONA_METADATA['ops-policy'],
]);

const PERSONA_INTENT_RULES: ReadonlyArray<{
  personaId: OnboardingPersonaId;
  patterns: readonly RegExp[];
}> = [
  {
    personaId: 'ops-policy',
    patterns: [
      /\bops(?:[\s-]admin|[\s-]policy)?\b/i,
      /\bpolicy\b/i,
      /\bsla\b/i,
      /\bdual[\s-]approval\b/i,
      /\bguardrail/i,
      /\b12h\b/i,
    ],
  },
  {
    personaId: 'vendor',
    patterns: [
      /\bvendor\b/i,
      /\bpartner\b/i,
      /\bsoc\s*2\b/i,
      /\bwebhook/i,
      /\bsandbox\b/i,
      /\bapi\s+integration\b/i,
    ],
  },
  {
    personaId: 'contractor',
    patterns: [
      /\bcontractor\b/i,
      /\bfreelanc/i,
      /\bw-?9\b/i,
      /\bein\b/i,
      /\b1099\b/i,
      /\bnda\b/i,
      /\b\d+\s*h(?:\/wk|ours?)\b/i,
    ],
  },
  {
    personaId: 'fte',
    patterns: [
      /\bfte\b/i,
      /\bfull[\s-]time\b/i,
      /\bemployee\b/i,
      /\bstaff\s+engineer\b/i,
      /\bsoftware\s+engineer\b/i,
      /\bworkstation\b/i,
      /\bubuntu\b/i,
      /\blinux\b/i,
      /\bmacos\b/i,
      /\bbenefits\b/i,
    ],
  },
];

export function detectPersonaFromPrompt(
  prompt: string,
  fallbackPersona: OnboardingPersonaId
): OnboardingPersonaId {
  const trimmed = prompt.trim();
  if (!trimmed) return fallbackPersona;

  let bestPersona: OnboardingPersonaId = fallbackPersona;
  let highestScore = 0;

  for (const rule of PERSONA_INTENT_RULES) {
    let score = 0;
    for (const pattern of rule.patterns) {
      if (pattern.test(trimmed)) {
        score += 1;
      }
    }
    if (score > highestScore) {
      highestScore = score;
      bestPersona = rule.personaId;
    }
  }

  return highestScore > 0 ? bestPersona : fallbackPersona;
}

export function buildSampleDataModel(
  personaId: OnboardingPersonaId
): Record<string, unknown> {
  switch (personaId) {
    case 'fte':
      return {
        fullName: 'Ada Lovelace',
        workEmail: 'ada.lovelace@acme.io',
        hardwareOs: 'linux-ubuntu',
        benefitsTier: 'standard-plus',
        provisionGithub: true,
        provisionSlack: true,
        securityAccepted: true,
      };
    case 'contractor':
      return {
        contractorName: 'Grace Hopper',
        contactEmail: 'grace@compiler.dev',
        entityName: 'Compiler Systems LLC',
        taxId: '12-3456789',
        weeklyHours: 20,
        accessScope: 'staging-readonly',
        ndaAccepted: true,
      };
    case 'vendor':
      return {
        organizationName: 'Acme Telemetry Inc.',
        technicalContactEmail: 'secops@acmetelemetry.com',
        sandboxScope: 'webhooks:read_write',
        webhookUrl: 'https://acmetelemetry.com',
        soc2Attested: true,
      };
    case 'ops-policy':
      return {
        policyOwnerEmail: 'ops-lead@acme.io',
        targetPersona: 'contractor',
        slaHours: 12,
        requireDualApproval: true,
        policyNotes: 'Require dual Ops & Security review for external cohorts.',
      };
  }
}

export function isOnboardingPersonaId(value: unknown): value is OnboardingPersonaId {
  return (
    value === 'fte' ||
    value === 'contractor' ||
    value === 'vendor' ||
    value === 'ops-policy'
  );
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface ValidatedSubmission {
  personaId: OnboardingPersonaId;
  applicantName: string;
  applicantEmail: string;
  payload: Record<string, unknown>;
}

export type ValidationResult =
  | { ok: true; data: ValidatedSubmission }
  | { ok: false; issues: ValidationIssue[] };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TAX_ID_REGEX = /^(\d{2}-\d{7}|\d{3}-\d{2}-\d{4})$/;

function asNonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asBoolean(value: unknown): boolean {
  return value === true || value === 'true';
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateOpsPolicySubmission(rawDataModel: Record<string, unknown>): ValidationResult {
  const issues: ValidationIssue[] = [];
  const policyOwnerEmail = asNonEmptyString(rawDataModel.policyOwnerEmail);
  const targetPersona = asNonEmptyString(rawDataModel.targetPersona);
  const slaHours = asFiniteNumber(rawDataModel.slaHours);
  const policyNotes = asNonEmptyString(rawDataModel.policyNotes);

  if (!EMAIL_REGEX.test(policyOwnerEmail)) {
    issues.push({
      field: 'policyOwnerEmail',
      message: 'Valid Ops Admin email is required.',
    });
  }
  if (!targetPersona) {
    issues.push({ field: 'targetPersona', message: 'Select a target onboarding persona.' });
  }
  const slaAllowedRange = slaHours !== null && slaHours >= 1 && slaHours <= 72;
  if (!slaAllowedRange) {
    issues.push({
      field: 'slaHours',
      message: 'Approval SLA window must be between 1 and 72 hours.',
    });
  }
  if (policyNotes.length <= 5) {
    issues.push({
      field: 'policyNotes',
      message: 'Provide a concise policy rule description (at least 6 characters).',
    });
  }

  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    data: {
      personaId: 'ops-policy',
      applicantName: `Ops Policy (${targetPersona})`,
      applicantEmail: policyOwnerEmail.toLowerCase(),
      payload: {
        policyOwnerEmail: policyOwnerEmail.toLowerCase(),
        targetPersona,
        slaHours,
        requireDualApproval: asBoolean(rawDataModel.requireDualApproval),
        policyNotes,
      },
    },
  };
}

function validateVendorSubmission(rawDataModel: Record<string, unknown>): ValidationResult {
  const issues: ValidationIssue[] = [];
  const organizationName = asNonEmptyString(rawDataModel.organizationName);
  const technicalContactEmail = asNonEmptyString(rawDataModel.technicalContactEmail);
  const sandboxScope = asNonEmptyString(rawDataModel.sandboxScope);
  const webhookUrl = asNonEmptyString(rawDataModel.webhookUrl);
  const soc2Attested = asBoolean(rawDataModel.soc2Attested);

  if (!organizationName || organizationName.length <= 1) {
    issues.push({
      field: 'organizationName',
      message: 'Vendor organization name is required.',
    });
  }
  if (!EMAIL_REGEX.test(technicalContactEmail)) {
    issues.push({
      field: 'technicalContactEmail',
      message: 'Valid technical contact email is required.',
    });
  }
  if (!sandboxScope) {
    issues.push({ field: 'sandboxScope', message: 'Select an API sandbox scope.' });
  }
  if (!isValidHttpsUrl(webhookUrl)) {
    issues.push({
      field: 'webhookUrl',
      message: `Webhook callback URL must be a valid ${['https', '://'].join('')} endpoint.`,
    });
  }
  if (!soc2Attested) {
    issues.push({
      field: 'soc2Attested',
      message: 'SOC2 Type II / ISO 27001 security attestation is required.',
    });
  }

  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    data: {
      personaId: 'vendor',
      applicantName: organizationName,
      applicantEmail: technicalContactEmail.toLowerCase(),
      payload: {
        organizationName,
        technicalContactEmail: technicalContactEmail.toLowerCase(),
        sandboxScope,
        webhookUrl,
        soc2Attested: true,
      },
    },
  };
}

function validateFteSubmission(rawDataModel: Record<string, unknown>): ValidationResult {
  const issues: ValidationIssue[] = [];
  const fullName = asNonEmptyString(rawDataModel.fullName);
  const workEmail = asNonEmptyString(rawDataModel.workEmail);
  const hardwareOs = asNonEmptyString(rawDataModel.hardwareOs);
  const benefitsTier = asNonEmptyString(rawDataModel.benefitsTier);
  const securityAccepted = asBoolean(rawDataModel.securityAccepted);

  if (fullName.length < 2) {
    issues.push({ field: 'fullName', message: 'Full legal name is required.' });
  }
  if (!EMAIL_REGEX.test(workEmail)) {
    issues.push({ field: 'workEmail', message: 'Valid corporate email is required.' });
  }
  if (!hardwareOs) {
    issues.push({ field: 'hardwareOs', message: 'Select a primary workstation OS.' });
  }
  if (!benefitsTier) {
    issues.push({ field: 'benefitsTier', message: 'Select a payroll & benefits tier.' });
  }
  if (!securityAccepted) {
    issues.push({
      field: 'securityAccepted',
      message: 'Security & acceptable-use policy must be acknowledged.',
    });
  }

  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    data: {
      personaId: 'fte',
      applicantName: fullName,
      applicantEmail: workEmail.toLowerCase(),
      payload: {
        fullName,
        workEmail: workEmail.toLowerCase(),
        hardwareOs,
        benefitsTier,
        provisionGithub: asBoolean(rawDataModel.provisionGithub),
        provisionSlack: asBoolean(rawDataModel.provisionSlack),
        securityAccepted: true,
      },
    },
  };
}

function validateContractorSubmission(rawDataModel: Record<string, unknown>): ValidationResult {
  const issues: ValidationIssue[] = [];
  const contractorName = asNonEmptyString(rawDataModel.contractorName);
  const contactEmail = asNonEmptyString(rawDataModel.contactEmail);
  const entityName = asNonEmptyString(rawDataModel.entityName);
  const taxId = asNonEmptyString(rawDataModel.taxId);
  const weeklyHours = asFiniteNumber(rawDataModel.weeklyHours);
  const ndaAccepted = asBoolean(rawDataModel.ndaAccepted);

  if (contractorName.length === 0 || contractorName.length === 1) {
    issues.push({ field: 'contractorName', message: 'Contractor name is required.' });
  }

  if (!EMAIL_REGEX.test(contactEmail)) {
    issues.push({ field: 'contactEmail', message: 'Valid contact email is required.' });
  }

  if (entityName.length === 0 || entityName.length === 1) {
    issues.push({ field: 'entityName', message: 'Legal tax entity / LLC name is required.' });
  }

  if (!TAX_ID_REGEX.test(taxId)) {
    issues.push({
      field: 'taxId',
      message: 'Tax ID must match EIN (XX-XXXXXXX) or SSN (XXX-XX-XXXX) format.',
    });
  }

  const isWeeklyHoursValid =
    weeklyHours !== null &&
    Math.max(5, Math.min(40, weeklyHours)) === weeklyHours;
  if (!isWeeklyHoursValid) {
    issues.push({
      field: 'weeklyHours',
      message: 'Weekly hour cap must be between 5 and 40 hours.',
    });
  }

  if (!ndaAccepted) {
    issues.push({
      field: 'ndaAccepted',
      message: 'Mutual NDA and IP assignment must be accepted.',
    });
  }

  if (issues.length !== 0) return { ok: false, issues };

  return {
    ok: true,
    data: {
      personaId: 'contractor',
      applicantName: `${contractorName} (${entityName})`,
      applicantEmail: contactEmail.toLowerCase(),
      payload: {
        contractorName,
        contactEmail: contactEmail.toLowerCase(),
        entityName,
        taxId,
        weeklyHours,
        accessScope: asNonEmptyString(rawDataModel.accessScope) || 'staging-readonly',
        ndaAccepted: true,
      },
    },
  };
}

export function validatePersonaSubmission(
  personaId: unknown,
  rawDataModel: Record<string, unknown>
): ValidationResult {
  if (!isOnboardingPersonaId(personaId)) {
    return {
      ok: false,
      issues: [{ field: 'personaId', message: 'Invalid onboarding persona selected.' }],
    };
  }

  switch (personaId) {
    case 'fte':
      return validateFteSubmission(rawDataModel);
    case 'contractor':
      return validateContractorSubmission(rawDataModel);
    case 'vendor':
      return validateVendorSubmission(rawDataModel);
    case 'ops-policy':
      return validateOpsPolicySubmission(rawDataModel);
  }
}

export type WizardStepNumber = 1 | 2 | 3 | 4;
export type ValidatedWizardStep = 2 | 3 | 4;

export type WizardStepValidationResult =
  | { ok: true }
  | { ok: false; issues: ValidationIssue[] };

const STEP_FIELDS_BY_PERSONA: Readonly<
  Record<OnboardingPersonaId, Readonly<Record<ValidatedWizardStep, readonly string[]>>>
> = Object.freeze({
  fte: Object.freeze({
    2: Object.freeze(['fullName', 'workEmail']),
    3: Object.freeze(['hardwareOs', 'benefitsTier', 'provisionGithub', 'provisionSlack']),
    4: Object.freeze(['securityAccepted']),
  }),
  contractor: Object.freeze({
    2: Object.freeze(['contractorName', 'contactEmail', 'entityName', 'taxId']),
    3: Object.freeze(['weeklyHours', 'accessScope']),
    4: Object.freeze(['ndaAccepted']),
  }),
  vendor: Object.freeze({
    2: Object.freeze(['organizationName', 'technicalContactEmail']),
    3: Object.freeze(['sandboxScope', 'webhookUrl']),
    4: Object.freeze(['soc2Attested']),
  }),
  'ops-policy': Object.freeze({
    2: Object.freeze(['policyOwnerEmail', 'targetPersona']),
    3: Object.freeze(['slaHours', 'requireDualApproval', 'policyNotes']),
    4: Object.freeze([]),
  }),
});

export function validateWizardStep(
  step: ValidatedWizardStep,
  personaId: OnboardingPersonaId,
  rawDataModel: Record<string, unknown>
): WizardStepValidationResult {
  const fullResult = validatePersonaSubmission(personaId, rawDataModel);
  if (fullResult.ok) {
    return { ok: true };
  }

  const allowedFields = new Set(STEP_FIELDS_BY_PERSONA[personaId][step]);
  const stepIssues = fullResult.issues.filter((issue) =>
    allowedFields.has(issue.field)
  );

  if (stepIssues.length > 0) {
    return { ok: false, issues: stepIssues };
  }

  return { ok: true };
}
