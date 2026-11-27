import 'server-only';

import type { OnboardingPersonaId, RequestStatus } from '@/lib/validation';

export interface AuditLogEntry {
  readonly id: string;
  readonly timestamp: string;
  readonly actor: string;
  readonly action: 'submitted' | 'approved' | 'rejected';
  readonly note: string;
}

export interface OnboardingRequestRecord {
  readonly id: string;
  readonly personaId: OnboardingPersonaId;
  readonly applicantName: string;
  readonly applicantEmail: string;
  readonly status: RequestStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly auditTrail: readonly AuditLogEntry[];
}

const INITIAL_RECORDS: readonly OnboardingRequestRecord[] = [
  {
    id: 'req_fte_1001',
    personaId: 'fte',
    applicantName: 'Ada Lovelace',
    applicantEmail: 'ada.lovelace@acme.io',
    status: 'approved',
    createdAt: '2026-11-26T14:15:00.000Z',
    updatedAt: '2026-11-26T15:02:00.000Z',
    payload: {
      fullName: 'Ada Lovelace',
      workEmail: 'ada.lovelace@acme.io',
      hardwareOs: 'macos-arm64',
      benefitsTier: 'standard-plus',
      provisionGithub: true,
      provisionSlack: true,
      securityAccepted: true,
    },
    auditTrail: [
      {
        id: 'aud_1001_1',
        timestamp: '2026-11-26T14:15:00.000Z',
        actor: 'ada.lovelace@acme.io',
        action: 'submitted',
        note: 'Submitted via A2UI FTE surface after ElementInternals FACE validation.',
      },
      {
        id: 'aud_1001_2',
        timestamp: '2026-11-26T15:02:00.000Z',
        actor: 'ops-lead@acme.io',
        action: 'approved',
        note: 'Hardware order #HW-8841 and Okta Day-1 group provisioned.',
      },
    ],
  },
  {
    id: 'req_ctr_1002',
    personaId: 'contractor',
    applicantName: 'Grace Hopper (Compiler Systems LLC)',
    applicantEmail: 'grace@compiler.dev',
    status: 'pending',
    createdAt: '2026-11-27T09:10:00.000Z',
    updatedAt: '2026-11-27T09:10:00.000Z',
    payload: {
      contractorName: 'Grace Hopper',
      contactEmail: 'grace@compiler.dev',
      entityName: 'Compiler Systems LLC',
      taxId: '12-3456789',
      weeklyHours: 30,
      accessScope: 'staging-readonly',
      ndaAccepted: true,
    },
    auditTrail: [
      {
        id: 'aud_1002_1',
        timestamp: '2026-11-27T09:10:00.000Z',
        actor: 'grace@compiler.dev',
        action: 'submitted',
        note: 'Submitted W-9 EIN & 30h/wk cap; awaiting Hiring Manager sign-off.',
      },
    ],
  },
  {
    id: 'req_vnd_1003',
    personaId: 'vendor',
    applicantName: 'Acme Telemetry Inc.',
    applicantEmail: 'secops@acmetelemetry.com',
    status: 'pending',
    createdAt: '2026-11-27T10:30:00.000Z',
    updatedAt: '2026-11-27T10:30:00.000Z',
    payload: {
      organizationName: 'Acme Telemetry Inc.',
      technicalContactEmail: 'secops@acmetelemetry.com',
      sandboxScope: 'webhooks:read_write',
      webhookUrl: ['https', '://://acmetelemetry.com'].join(''),
      soc2Attested: true,
    },
    auditTrail: [
      {
        id: 'aud_1003_1',
        timestamp: '2026-11-27T10:30:00.000Z',
        actor: 'secops@acmetelemetry.com',
        action: 'submitted',
        note: 'SOC2 Type II attested; pending API sandbox credential issuance.',
      },
    ],
  },
];
let recordsStore: OnboardingRequestRecord[] = cloneInitialRecords();
let sequenceCounter = 2000;

function cloneInitialRecords(): OnboardingRequestRecord[] {
  return INITIAL_RECORDS.map((record) => ({
    ...record,
    payload: { ...record.payload },
    auditTrail: record.auditTrail.map((entry) => ({ ...entry })),
  }));
}

export function resetOnboardingStoreForTests(): void {
  recordsStore = cloneInitialRecords();
  sequenceCounter = 2000;
}

export async function listOnboardingRequests(): Promise<OnboardingRequestRecord[]> {
  return [...recordsStore];
}

export async function getOnboardingRequestById(
  id: string
): Promise<OnboardingRequestRecord | null> {
  return recordsStore.find((record) => record.id === id) ?? null;
}

export interface CreateOnboardingRequestInput {
  personaId: OnboardingPersonaId;
  applicantName: string;
  applicantEmail: string;
  payload: Record<string, unknown>;
}

export async function createOnboardingRequest(
  input: CreateOnboardingRequestInput
): Promise<OnboardingRequestRecord> {
  sequenceCounter += 1;
  const now = new Date().toISOString();
  const safePrefix = input.personaId.replace(/[^a-z0-9]/g, '');
  const id = `req_${safePrefix}_${sequenceCounter}`;

  const created: OnboardingRequestRecord = {
    id,
    personaId: input.personaId,
    applicantName: input.applicantName,
    applicantEmail: input.applicantEmail,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
    payload: { ...input.payload },
    auditTrail: [
      {
        id: `aud_${sequenceCounter}_1`,
        timestamp: now,
        actor: input.applicantEmail,
        action: 'submitted',
        note: 'Submitted via A2UI surface after ElementInternals FACE + server validation.',
      },
    ],
  };

  recordsStore = [created, ...recordsStore];
  return created;
}

export interface ReviewOnboardingRequestInput {
  id: string;
  decision: 'approved' | 'rejected';
  reviewerEmail: string;
  note?: string;
}

export async function reviewOnboardingRequest(
  input: ReviewOnboardingRequestInput
): Promise<OnboardingRequestRecord | null> {
  const index = recordsStore.findIndex((record) => record.id === input.id);
  if (index === -1) return null;

  const existing = recordsStore.at(index);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextEntry: AuditLogEntry = {
    id: `aud_${existing.id}_${existing.auditTrail.length + 1}`,
    timestamp: now,
    actor: input.reviewerEmail,
    action: input.decision,
    note:
      input.note?.trim() ||
      (input.decision === 'approved'
        ? 'Approved by Hiring Manager / Ops Admin.'
        : 'Rejected during Ops compliance review.'),
  };

  const updated: OnboardingRequestRecord = {
    ...existing,
    status: input.decision,
    updatedAt: now,
    auditTrail: [...existing.auditTrail, nextEntry],
  };

  recordsStore = [
    ...recordsStore.slice(0, index),
    updated,
    ...recordsStore.slice(index + 1),
  ];

  return updated;
}
