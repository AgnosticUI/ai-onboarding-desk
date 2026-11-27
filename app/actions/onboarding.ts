'use server';

import { revalidatePath } from 'next/cache';
import type { SurfaceSubmissionOutcome } from '@/components/client/AgentSurfaceIsland';
import {
  createOnboardingRequest,
  reviewOnboardingRequest,
} from '@/lib/store';
import {
  PERSONA_METADATA,
  validatePersonaSubmission,
  type OnboardingPersonaId,
} from '@/lib/validation';

const REVIEWER_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ReviewActionInput {
  id: string;
  decision: 'approved' | 'rejected';
  reviewerEmail: string;
  note?: string;
}

export interface ReviewActionOutcome {
  ok: boolean;
  message: string;
}

export async function submitOnboardingAction(
  personaId: OnboardingPersonaId,
  rawDataModel: Record<string, unknown>
): Promise<SurfaceSubmissionOutcome> {
  const result = validatePersonaSubmission(personaId, rawDataModel);

  if (!result.ok) {
    return {
      ok: false,
      message: 'Server validation rejected incomplete or invalid onboarding fields.',
      issues: result.issues,
    };
  }

  const created = await createOnboardingRequest({
    personaId: result.data.personaId,
    applicantName: result.data.applicantName,
    applicantEmail: result.data.applicantEmail,
    payload: result.data.payload,
  });

  revalidatePath('/');

  return {
    ok: true,
    requestId: created.id,
    message: `Submitted ${PERSONA_METADATA[created.personaId].shortLabel} request (${created.id}) to the live audit ledger.`,
  };
}

export async function reviewOnboardingAction(
  input: ReviewActionInput
): Promise<ReviewActionOutcome> {
  const cleanId = typeof input.id === 'string' ? input.id.trim() : '';
  const cleanEmail =
    typeof input.reviewerEmail === 'string'
      ? input.reviewerEmail.trim().toLowerCase()
      : '';

  if (!cleanId) {
    return { ok: false, message: 'Missing onboarding request ID.' };
  }

  if (input.decision !== 'approved' && input.decision !== 'rejected') {
    return { ok: false, message: 'Decision must be approved or rejected.' };
  }

  if (!REVIEWER_EMAIL_REGEX.test(cleanEmail)) {
    return { ok: false, message: 'Valid reviewer email is required.' };
  }

  const updated = await reviewOnboardingRequest({
    id: cleanId,
    decision: input.decision,
    reviewerEmail: cleanEmail,
    note: input.note,
  });

  if (!updated) {
    return { ok: false, message: `Request ${cleanId} was not found.` };
  }

  revalidatePath('/');
  revalidatePath(`/requests/${cleanId}`);

  return {
    ok: true,
    message: `Request ${cleanId} marked ${input.decision} by ${cleanEmail}.`,
  };
}
