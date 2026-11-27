'use client';

import dynamic from 'next/dynamic';
import type { RequestStatus } from '@/lib/validation';

const LazyRequestReviewPanel = dynamic(
  () =>
    import('@/components/client/RequestReviewPanel').then(
      (mod) => mod.RequestReviewPanel
    ),
  {
    ssr: false,
    loading: () => (
      <div
        aria-busy="true"
        className="min-h-[11rem] rounded-lg border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-secondary)] p-4 text-xs text-[var(--ag-text-muted)]"
      >
        Loading Manager / Ops approval controls...
      </div>
    ),
  }
);

interface RequestReviewMountProps {
  requestId: string;
  currentStatus: RequestStatus;
}

export function RequestReviewMount(props: RequestReviewMountProps) {
  return <LazyRequestReviewPanel {...props} />;
}
