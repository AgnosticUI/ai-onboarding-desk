import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePathMock = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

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

function resetMockDb() {
  mockRows.clear();
  mockRows.set('req_ctr_1002', {
    id: 'req_ctr_1002',
    personaId: 'contractor',
    applicantName: 'Grace Hopper (Compiler Systems LLC)',
    applicantEmail: 'grace@compiler.dev',
    status: 'pending',
    createdAt: new Date('2026-11-27T09:10:00.000Z'),
    updatedAt: new Date('2026-11-27T09:10:00.000Z'),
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
        requestId: 'req_ctr_1002',
        timestamp: new Date('2026-11-27T09:10:00.000Z'),
        actor: 'grace@compiler.dev',
        action: 'submitted',
        note: 'Submitted W-9 EIN & 30h/wk cap.',
      },
    ],
  });
}

vi.mock('@/lib/prisma', () => ({
  prisma: {
    onboardingRequest: {
      findMany: vi.fn(async () => Array.from(mockRows.values())),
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
  reviewOnboardingAction,
  submitOnboardingAction,
} from '@/app/actions/onboarding';
import { getOnboardingRequestById, listOnboardingRequests } from '@/lib/store';

describe('app/actions/onboarding Server Actions', () => {
  beforeEach(() => {
    resetMockDb();
    revalidatePathMock.mockReset();
  });

  it('rejects invalid surface payloads at the Server Action boundary without mutating or revalidating', async () => {
    const invalidOutcome = await submitOnboardingAction('fte', {
      fullName: 'A',
      workEmail: 'not-an-email',
      hardwareOs: '',
      benefitsTier: '',
      securityAccepted: false,
    });

    expect(invalidOutcome.ok).toBe(false);
    expect(invalidOutcome.issues?.length).toBeGreaterThanOrEqual(4);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it('persists valid submissions via Prisma, blocks identical duplicate submissions, and revalidates "/"', async () => {
    const ftePayload = {
      fullName: 'Katherine Johnson',
      workEmail: 'katherine@acme.io',
      hardwareOs: 'macos-arm64',
      benefitsTier: 'standard-plus',
      provisionGithub: true,
      provisionSlack: true,
      securityAccepted: true,
    };

    const validOutcome = await submitOnboardingAction('fte', ftePayload);

    expect(validOutcome.ok).toBe(true);
    expect(validOutcome.requestId).toMatch(/^req_fte_/);
    expect(revalidatePathMock).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).toHaveBeenCalledWith('/');

    if (validOutcome.requestId) {
      const stored = await getOnboardingRequestById(validOutcome.requestId);
      expect(stored?.applicantName).toBe('Katherine Johnson');
      expect(stored?.status).toBe('pending');
    }

    const duplicateOutcome = await submitOnboardingAction('fte', ftePayload);
    expect(duplicateOutcome.ok).toBe(false);
    expect(duplicateOutcome.requestId).toBe(validOutcome.requestId);
    expect(duplicateOutcome.message).toContain('already submitted');
    expect(revalidatePathMock).toHaveBeenCalledTimes(1);

    const allRecords = await listOnboardingRequests();
    const matching = allRecords.filter(
      (r) => r.applicantEmail === 'katherine@acme.io'
    );
    expect(matching).toHaveLength(1);
  });

  it('validates reviewer email/decision, updates status + audit trail, and revalidates "/" and "/requests/[id]"', async () => {
    const badReview = await reviewOnboardingAction({
      id: 'req_ctr_1002',
      decision: 'approved',
      reviewerEmail: 'not-an-email',
    });
    expect(badReview.ok).toBe(false);
    expect(revalidatePathMock).not.toHaveBeenCalled();

    const approved = await reviewOnboardingAction({
      id: 'req_ctr_1002',
      decision: 'approved',
      reviewerEmail: 'Hiring-Mgr@Acme.io',
      note: 'Verified W-9 entity and 30h/wk cap.',
    });

    expect(approved.ok).toBe(true);
    expect(revalidatePathMock).toHaveBeenCalledWith('/');
    expect(revalidatePathMock).toHaveBeenCalledWith('/requests/req_ctr_1002');

    const updated = await getOnboardingRequestById('req_ctr_1002');
    expect(updated?.status).toBe('approved');
    expect(updated?.auditTrail.at(-1)?.actor).toBe('hiring-mgr@acme.io');
  });
});
