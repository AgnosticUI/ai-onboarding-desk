import { beforeEach, describe, expect, it, vi } from 'vitest';

interface MockAuditRow {
  id: string;
  requestId: string;
  timestamp: Date;
  actor: string;
  action: string;
  note: string;
}

interface MockRequestRow {
  id: string;
  personaId: string;
  applicantName: string;
  applicantEmail: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  payload: Record<string, unknown>;
  auditTrail: MockAuditRow[];
}

const mockRows = new Map<string, MockRequestRow>();

function seedMockRows() {
  mockRows.clear();
  mockRows.set('req_fte_1001', {
    id: 'req_fte_1001',
    personaId: 'fte',
    applicantName: 'Ada Lovelace',
    applicantEmail: 'ada.lovelace@acme.io',
    status: 'approved',
    createdAt: new Date('2026-11-26T14:15:00.000Z'),
    updatedAt: new Date('2026-11-26T15:02:00.000Z'),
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
        requestId: 'req_fte_1001',
        timestamp: new Date('2026-11-26T14:15:00.000Z'),
        actor: 'ada.lovelace@acme.io',
        action: 'submitted',
        note: 'Submitted via A2UI FTE surface.',
      },
    ],
  });
}

vi.mock('@/lib/prisma', () => ({
  prisma: {
    onboardingRequest: {
      findMany: vi.fn(async () =>
        Array.from(mockRows.values()).sort(
          (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
        )
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        mockRows.get(where.id) ?? null
      ),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            id: string;
            personaId: string;
            applicantName: string;
            applicantEmail: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            payload: Record<string, unknown>;
            auditTrail: {
              create: {
                timestamp: Date;
                actor: string;
                action: string;
                note: string;
              };
            };
          };
        }) => {
          const row: MockRequestRow = {
            id: data.id,
            personaId: data.personaId,
            applicantName: data.applicantName,
            applicantEmail: data.applicantEmail,
            status: data.status,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
            payload: data.payload,
            auditTrail: [
              {
                id: `aud_${Date.now()}`,
                requestId: data.id,
                ...data.auditTrail.create,
              },
            ],
          };
          mockRows.set(row.id, row);
          return row;
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: {
            status: string;
            updatedAt: Date;
            auditTrail: {
              create: {
                timestamp: Date;
                actor: string;
                action: string;
                note: string;
              };
            };
          };
        }) => {
          const existing = mockRows.get(where.id);
          if (!existing) return null;
          existing.status = data.status;
          existing.updatedAt = data.updatedAt;
          existing.auditTrail.push({
            id: `aud_${Date.now()}`,
            requestId: where.id,
            ...data.auditTrail.create,
          });
          return existing;
        }
      ),
    },
  },
}));

import {
  createOnboardingRequest,
  getOnboardingRequestById,
  listOnboardingRequests,
  reviewOnboardingRequest,
} from '@/lib/store';
import { validatePersonaSubmission } from '@/lib/validation';

describe('lib/store Prisma-backed onboarding request & audit trail store', () => {
  beforeEach(() => {
    seedMockRows();
  });

  it('retrieves seeded onboarding records that pass schema validation and returns null for unknown IDs', async () => {
    const all = await listOnboardingRequests();
    expect(all.length).toBeGreaterThanOrEqual(1);

    for (const record of all) {
      const validation = validatePersonaSubmission(record.personaId, {
        ...record.payload,
      });
      expect(validation.ok).toBe(true);
    }

    const fetched = await getOnboardingRequestById('req_fte_1001');
    expect(fetched?.applicantName).toBe('Ada Lovelace');

    const missing = await getOnboardingRequestById('req_does_not_exist');
    expect(missing).toBeNull();
  });

  it('creates requests with pending status and appends immutable audit entries on review', async () => {
    const created = await createOnboardingRequest({
      personaId: 'fte',
      applicantName: 'Alan Turing',
      applicantEmail: 'alan@acme.io',
      payload: {
        fullName: 'Alan Turing',
        workEmail: 'alan@acme.io',
        hardwareOs: 'linux-ubuntu',
        benefitsTier: 'standard-plus',
        provisionGithub: true,
        provisionSlack: true,
        securityAccepted: true,
      },
    });

    expect(created.id).toMatch(/^req_fte_/);
    expect(created.status).toBe('pending');
    expect(created.auditTrail).toHaveLength(1);
    expect(created.auditTrail.at(0)?.action).toBe('submitted');

    const allAfterCreate = await listOnboardingRequests();
    expect(allAfterCreate.at(0)?.id).toBe(created.id);

    const approved = await reviewOnboardingRequest({
      id: created.id,
      decision: 'approved',
      reviewerEmail: 'hiring-mgr@acme.io',
      note: 'Approved workstation and repo provisioning.',
    });

    expect(approved).not.toBeNull();
    expect(approved?.status).toBe('approved');
    expect(approved?.auditTrail).toHaveLength(2);
    expect(approved?.auditTrail.at(1)?.action).toBe('approved');
    expect(approved?.auditTrail.at(1)?.actor).toBe('hiring-mgr@acme.io');

    const missingReview = await reviewOnboardingRequest({
      id: 'req_missing_999',
      decision: 'rejected',
      reviewerEmail: 'ops@acme.io',
      note: 'Missing docs.',
    });
    expect(missingReview).toBeNull();
  });
});
