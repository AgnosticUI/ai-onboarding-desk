import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { RequestReviewMount } from '@/components/client/RequestReviewMount';
import { getOnboardingRequestById } from '@/lib/store';
import { PERSONA_METADATA, type RequestStatus } from '@/lib/validation';

interface RequestDetailPageProps {
  params: Promise<{ id: string }>;
}

function statusPillClass(status: RequestStatus): string {
  switch (status) {
    case 'approved':
      return 'border-emerald-300 bg-emerald-50 text-emerald-900';
    case 'rejected':
      return 'border-rose-300 bg-rose-50 text-rose-900';
    case 'pending':
      return 'border-amber-300 bg-amber-50 text-amber-900';
  }
}

function RequestDetailFallback() {
  return (
    <div className="rounded-lg border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] p-6 text-xs text-[var(--ag-text-muted)]">
      Loading onboarding request &amp; immutable audit ledger...
    </div>
  );
}

async function RequestDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await getOnboardingRequestById(id);

  if (!record) {
    notFound();
  }

  const persona = PERSONA_METADATA[record.personaId];
  const payloadEntries = Object.entries(record.payload);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/"
          className="text-xs font-medium text-[var(--ag-primary-text)] hover:underline"
        >
          ← Back to Generative Onboarding Desk
        </Link>
        <span className="font-mono text-xs text-[var(--ag-text-muted)]">
          {record.id}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <header className="rounded-lg border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] p-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ag-primary-text)]">
                  {persona.label}
                </p>
                <h1 className="mt-1 text-xl font-bold text-[var(--ag-text-primary)]">
                  {record.applicantName}
                </h1>
                <p className="text-sm text-[var(--ag-text-secondary)]">
                  {record.applicantEmail}
                </p>
              </div>

              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${statusPillClass(record.status)}`}
              >
                {record.status}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[var(--ag-border-subtle)] pt-4 text-xs">
              <div>
                <dt className="text-[var(--ag-text-muted)]">Submitted At</dt>
                <dd className="mt-0.5 font-mono text-[var(--ag-text-primary)]">
                  {record.createdAt}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ag-text-muted)]">Last Updated</dt>
                <dd className="mt-0.5 font-mono text-[var(--ag-text-primary)]">
                  {record.updatedAt}
                </dd>
              </div>
            </dl>
          </header>

          <section
            aria-label="Validated onboarding payload"
            className="rounded-lg border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] p-5"
          >
            <h2 className="text-sm font-semibold text-[var(--ag-text-primary)]">
              Validated Surface Data Model
            </h2>
            <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
              {payloadEntries.map(([key, value]) => (
                <div
                  key={key}
                  className="rounded-md border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] p-2.5"
                >
                  <dt className="font-mono text-[11px] text-[var(--ag-text-muted)]">
                    {key}
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--ag-text-primary)] break-all">
                    {String(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className="lg:col-span-5 space-y-5">
          <RequestReviewMount
            requestId={record.id}
            currentStatus={record.status}
          />

          <section
            aria-label="Immutable compliance audit trail"
            className="rounded-lg border border-[var(--ag-border-subtle)] bg-[var(--ag-background-primary)] p-5"
          >
            <h2 className="text-sm font-semibold text-[var(--ag-text-primary)]">
              Immutable Audit Ledger ({record.auditTrail.length})
            </h2>
            <ol className="mt-3 space-y-3">
              {record.auditTrail.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-md border border-[var(--ag-border-subtle)] bg-[var(--ag-background-secondary)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold uppercase text-[var(--ag-primary-text)]">
                      {entry.action}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ag-text-muted)]">
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--ag-text-primary)]">{entry.note}</p>
                  <p className="mt-1 font-mono text-[11px] text-[var(--ag-text-secondary)]">
                    Actor: {entry.actor}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function RequestDetailPage({
  params,
}: RequestDetailPageProps) {
  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6">
      <Suspense fallback={<RequestDetailFallback />}>
        <RequestDetailContent params={params} />
      </Suspense>
    </main>
  );
}
