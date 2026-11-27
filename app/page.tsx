import { Suspense } from 'react';
import { submitOnboardingAction } from '@/app/actions/onboarding';
import { AgentSurfaceIsland } from '@/components/client/AgentSurfaceIsland';
import { RequestLedger } from '@/components/server/RequestLedger';
import { compilePersonaSurface } from '@/lib/compiler';

function LedgerFallback() {
  return (
    <div className="rounded-lg border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-secondary)] p-4 text-xs text-[var(--ag-text-muted)]">
      Loading onboarding ledger...
    </div>
  );
}

export default async function HomePage() {
  const initialMessages = compilePersonaSurface('fte');

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ag-text-primary)]">
          Day-1 Generative Onboarding Workspace
        </h1>
        <p className="mt-1 text-sm text-[var(--ag-text-secondary)]">
          Select an onboarding persona or tailor the prompt to stream governed AgnosticUI A2UI
          v1.0 surfaces with native <code className="font-mono text-xs">ElementInternals</code>{' '}
          validation and Server Action persistence.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <AgentSurfaceIsland
            initialPersonaId="fte"
            initialMessages={initialMessages}
            onSubmitSurface={submitOnboardingAction}
          />
        </div>

        <aside className="lg:col-span-5">
          <Suspense fallback={<LedgerFallback />}>
            <RequestLedger />
          </Suspense>
        </aside>
      </div>
    </main>
  );
}
