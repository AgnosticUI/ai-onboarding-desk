import { beforeEach, describe, expect, it, vi } from 'vitest';

const revalidatePathMock = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

import {
  reviewOnboardingAction,
  submitOnboardingAction,
} from '@/app/actions/onboarding';
import {
  getOnboardingRequestById,
  listOnboardingRequests,
  resetOnboardingStoreForTests,
} from '@/lib/store';

describe('app/actions/onboarding Server Actions', () => {
  beforeEach(() => {
    resetOnboardingStoreForTests();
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

  it('persists valid submissions to the store, blocks identical duplicate submissions, and revalidates "/"', async () => {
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
    const matching = allRecords.filter((r) => r.applicantEmail === 'katherine@acme.io');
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
