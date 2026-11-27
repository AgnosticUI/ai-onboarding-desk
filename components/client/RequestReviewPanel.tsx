'use client';

import { ReactButton } from 'agnosticui-core/button/react';
import { ReactFieldset } from 'agnosticui-core/fieldset/react';
import { ReactInput } from 'agnosticui-core/input/react';
import { useRef, useState, useTransition } from 'react';
import {
  reviewOnboardingAction,
  type ReviewActionOutcome,
} from '@/app/actions/onboarding';
import type { RequestStatus } from '@/lib/validation';

interface RequestReviewPanelProps {
  requestId: string;
  currentStatus: RequestStatus;
}

export function RequestReviewPanel({
  requestId,
  currentStatus,
}: RequestReviewPanelProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [reviewerEmail, setReviewerEmail] = useState('ops-lead@acme.io');
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState<ReviewActionOutcome | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDecision(decision: 'approved' | 'rejected') {
    const isFormValid = formRef.current?.reportValidity() ?? true;
    if (!isFormValid) {
      setOutcome({
        ok: false,
        message: 'Please provide a valid Approver Email before recording a decision.',
      });
      return;
    }

    startTransition(async () => {
      const result = await reviewOnboardingAction({
        id: requestId,
        decision,
        reviewerEmail,
        note,
      });
      setOutcome(result);
      if (result.ok) {
        setNote('');
      }
    });
  }

  return (
    <section
      aria-label="Hiring Manager and Ops Admin review controls"
      className="rounded-lg border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-secondary)] p-4 space-y-3"
    >
      <div>
        <h2 className="text-sm font-semibold text-[var(--ag-text-primary)]">
          Manager / Ops Approval Decision
        </h2>
        <p className="text-xs text-[var(--ag-text-secondary)]">
          Status: <span className="font-mono font-semibold uppercase">{currentStatus}</span>
        </p>
      </div>

      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          handleDecision('approved');
        }}
        className="space-y-4"
      >
        <ReactFieldset
          legend="Approver Verification & Audit Note"
          bordered={false}
          className="p-0 border-0"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <ReactInput
              id="reviewer-email-input"
              name="reviewerEmail"
              label="Approver Email"
              type="email"
              rounded={true}
              required
              value={reviewerEmail}
              onInput={(e) => {
                const target = e.target as HTMLInputElement | null;
                setReviewerEmail(target?.value ?? '');
              }}
            />

            <ReactInput
              id="reviewer-note-input"
              name="reviewerNote"
              label="Audit Note (Optional)"
              type="text"
              rounded={true}
              placeholder="Verified compliance gate & provisioning scope."
              value={note}
              onInput={(e) => {
                const target = e.target as HTMLInputElement | null;
                setNote(target?.value ?? '');
              }}
            />
          </div>
        </ReactFieldset>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <ReactButton
            type="button"
            variant="primary"
            shape="rounded"
            size="sm"
            disabled={isPending}
            onClick={() => handleDecision('approved')}
          >
            {isPending ? 'Recording...' : 'Approve & Provision'}
          </ReactButton>

          <ReactButton
            type="button"
            variant="danger"
            shape="rounded"
            size="sm"
            disabled={isPending}
            onClick={() => handleDecision('rejected')}
          >
            Reject Request
          </ReactButton>
        </div>
      </form>

      {outcome ? (
        <p
          role="status"
          className={`text-xs font-medium ${
            outcome.ok ? 'text-emerald-800' : 'text-rose-800'
          }`}
        >
          {outcome.message}
        </p>
      ) : null}
    </section>
  );
}
