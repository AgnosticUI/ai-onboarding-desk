import Link from 'next/link';
import { listOnboardingRequests } from '@/lib/store';
import { PERSONA_METADATA, type RequestStatus } from '@/lib/validation';

function statusBadgeStyle(status: RequestStatus): string {
  switch (status) {
    case 'approved':
      return 'border-emerald-300 bg-emerald-50 text-emerald-900';
    case 'rejected':
      return 'border-rose-300 bg-rose-50 text-rose-900';
    case 'pending':
      return 'border-amber-300 bg-amber-50 text-amber-900';
  }
}

export async function RequestLedger() {
  const requests = await listOnboardingRequests();

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;

  return (
    <section
      aria-label="Live onboarding request ledger"
      className="rounded-lg border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-primary)] p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--ag-border-subtle,#e5e7eb)]">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ag-text-primary)]">
            Live Onboarding Audit Ledger
          </h2>
          <p className="text-xs text-[var(--ag-text-secondary)]">
            Server-rendered via RSC · Revalidated on submit &amp; Ops approval
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-amber-900">
            {pendingCount} Pending
          </span>
          <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-emerald-900">
            {approvedCount} Approved
          </span>
        </div>
      </div>

      <ul className="divide-y divide-[var(--ag-border-subtle,#e5e7eb)] mt-1">
        {requests.map((record) => {
          const persona = PERSONA_METADATA[record.personaId];
          return (
            <li key={record.id} className="py-3 flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/requests/${record.id}`}
                    className="text-sm font-semibold text-[var(--ag-primary-text)] hover:underline break-words"
                  >
                    {record.applicantName}
                  </Link>
                  <p className="text-xs text-[var(--ag-text-secondary)] truncate">
                    {record.applicantEmail}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${statusBadgeStyle(record.status)}`}
                >
                  {record.status}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[var(--ag-text-muted)]">
                <span className="font-mono">
                  {persona.shortLabel} · {record.id}
                </span>
                <Link
                  href={`/requests/${record.id}`}
                  className="font-medium text-[var(--ag-primary)] hover:underline"
                >
                  Review &amp; Audit ({record.auditTrail.length}) →
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
