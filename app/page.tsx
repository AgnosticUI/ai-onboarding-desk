import { Suspense } from 'react';
import { submitOnboardingAction } from '@/app/actions/onboarding';
import { AgentSurfaceMount } from '@/components/client/AgentSurfaceMount';
import { RequestLedger } from '@/components/server/RequestLedger';
import { compilePersonaSurface } from '@/lib/compiler';

function LedgerFallback() {
  return (
    <div className="rounded-lg border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-4 text-xs text-(--ag-text-muted)">
      Loading onboarding ledger...
    </div>
  );
}

export default async function HomePage() {
  const initialMessages = compilePersonaSurface('fte');

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-(--ag-text-primary)">
            Day-1 Generative Onboarding
          </h1>
          <p className="mt-0.5 text-xs text-(--ag-text-secondary)">
            Follow the 4-step guided wizard to stream a governed A2UI surface with native FACE validation.
          </p>
        </div>

        <span className="inline-flex items-center rounded-full border border-(--ag-primary-border) bg-(--ag-primary-background) px-2.5 py-0.5 text-xs font-medium text-(--ag-primary-text)">
          @agnosticui/a2ui-react
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <AgentSurfaceMount
            initialPersonaId="fte"
            initialMessages={initialMessages}
            onSubmitSurface={submitOnboardingAction}
          />
        </div>

        <aside className="lg:col-span-4">
          <Suspense fallback={<LedgerFallback />}>
            <RequestLedger />
          </Suspense>
        </aside>
      </div>
    </main>
  );
}
