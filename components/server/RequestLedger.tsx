import Link from "next/link";
import { connection } from "next/server";
import { listOnboardingRequests } from "@/lib/store";
import { PERSONA_METADATA, type RequestStatus } from "@/lib/validation";

const SEEDED_RECORD_IDS = new Set([
  "req_fte_1001",
  "req_ctr_1002",
  "req_vnd_1003",
]);

function statusBadgeStyle(status: RequestStatus): string {
  switch (status) {
    case "approved":
      return "border-emerald-300 bg-emerald-50 text-emerald-900 [data-theme=dark]:border-emerald-700 [data-theme=dark]:bg-emerald-950/75 [data-theme=dark]:text-emerald-200";
    case "rejected":
      return "border-rose-300 bg-rose-50 text-rose-900 [data-theme=dark]:border-rose-700 [data-theme=dark]:bg-rose-950/75 [data-theme=dark]:text-rose-200";
    case "pending":
      return "border-amber-300 bg-amber-50 text-amber-900 [data-theme=dark]:border-amber-700 [data-theme=dark]:bg-amber-950/75 [data-theme=dark]:text-amber-200";
  }
}

export async function RequestLedger() {
  await connection();
  const requests = await listOnboardingRequests();

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const approvedCount = requests.filter((r) => r.status === "approved").length;

  return (
    <section
      aria-label="Live onboarding request ledger"
      className="rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-primary) p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-(--ag-border-subtle)">
        <h2 className="text-sm font-semibold text-balance text-(--ag-text-primary)">
          Onboarding Audit Ledger
        </h2>

        <div className="flex items-center gap-2 text-xs font-medium tabular-nums">
          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-amber-900 [data-theme=dark]:border-amber-700 [data-theme=dark]:bg-amber-950/75 [data-theme=dark]:text-amber-200">
            {pendingCount} Pending
          </span>
          <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-emerald-900 [data-theme=dark]:border-emerald-700 [data-theme=dark]:bg-emerald-950/75 [data-theme=dark]:text-emerald-200">
            {approvedCount} Approved
          </span>
        </div>
      </div>

      <ul className="divide-y divide-(--ag-border-subtle) mt-1">
        {requests.map((record, index) => {
          const persona = PERSONA_METADATA[record.personaId];
          const isNewlySubmitted =
            index === 0 && !SEEDED_RECORD_IDS.has(record.id);
          return (
            <li
              key={record.id}
              className={`py-3 px-1 flex flex-col gap-2 ${
                isNewlySubmitted ? "ledger-wedge-enter" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/requests/${record.id}`}
                    className="inline-flex min-h-11 sm:min-h-0 items-center py-0.5 text-sm font-semibold text-(--ag-primary-text) hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--ag-primary-border) rounded wrap-break-word"
                  >
                    {record.applicantName}
                  </Link>
                  <p className="text-xs text-(--ag-text-secondary) truncate">
                    {record.applicantEmail}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${statusBadgeStyle(record.status)}`}
                >
                  {record.status}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-(--ag-text-muted) tabular-nums">
                <span className="font-mono">
                  {persona.shortLabel} · {record.id}
                </span>
                <Link
                  href={`/requests/${record.id}`}
                  className="inline-flex min-h-11 sm:min-h-0 items-center py-0.5 font-medium text-(--ag-primary-text) hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--ag-primary-border) rounded"
                >
                  Audit ({record.auditTrail.length}) &rarr;
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
