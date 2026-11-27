'use client';

import type { A2uiWireMessage } from '@agnosticui/a2ui-react';
import dynamic from 'next/dynamic';
import type { SurfaceSubmissionOutcome } from '@/components/client/AgentSurfaceIsland';
import type { OnboardingPersonaId } from '@/lib/validation';

const LazyAgentSurfaceIsland = dynamic(
  () =>
    import('@/components/client/AgentSurfaceIsland').then(
      (mod) => mod.AgentSurfaceIsland
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-busy="true"
        className="min-h-[28rem] rounded-lg border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-secondary)] p-6 text-xs text-[var(--ag-text-muted)]"
      >
        Initializing AgnosticUI A2UI v1.0 surface &amp; ElementInternals FACE registry...
      </div>
    ),
  }
);

interface AgentSurfaceMountProps {
  initialPersonaId?: OnboardingPersonaId;
  initialMessages?: A2uiWireMessage[];
  onSubmitSurface?: (
    personaId: OnboardingPersonaId,
    dataModel: Record<string, unknown>
  ) => Promise<SurfaceSubmissionOutcome>;
}

export function AgentSurfaceMount(props: AgentSurfaceMountProps) {
  return <LazyAgentSurfaceIsland {...props} />;
}
