import { beforeEach, describe, expect, it } from 'vitest';
import {
  createOnboardingRequest,
  getOnboardingRequestById,
  listOnboardingRequests,
  resetOnboardingStoreForTests,
  reviewOnboardingRequest,
} from '@/lib/store';
import { validatePersonaSubmission } from '@/lib/validation';

describe('lib/store onboarding request & audit trail store', () => {
  beforeEach(() => {
    resetOnboardingStoreForTests();
  });

  it('seeds initial realistic onboarding records across personas that pass schema validation and retrieves by ID', async () => {
    const all = await listOnboardingRequests();
    expect(all.length).toBeGreaterThanOrEqual(3);

    for (const record of all) {
      const validation = validatePersonaSubmission(record.personaId, { ...record.payload });
      expect(validation.ok).toBe(true);
    }

    const first = all.at(0);
    expect(first).toBeDefined();
    if (!first) return;

    expect(first.auditTrail.length).toBeGreaterThanOrEqual(1);

    const fetched = await getOnboardingRequestById(first.id);
    expect(fetched).toEqual(first);

    const missing = await getOnboardingRequestById('req_does_not_exist');
    expect(missing).toBeNull();
  });

  it('prepends newly created requests with pending status and appends immutable audit entries on review', async () => {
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
