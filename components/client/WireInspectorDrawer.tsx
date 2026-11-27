'use client';

import type { A2uiWireMessage } from '@agnosticui/a2ui-react';
import { useState } from 'react';

interface WireInspectorDrawerProps {
  messages: readonly A2uiWireMessage[];
  liveDataModel: unknown;
  streamSource: 'built-in' | 'byok-openai' | 'initial-ssr';
}

export function WireInspectorDrawer({
  messages,
  liveDataModel,
  streamSource,
}: WireInspectorDrawerProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'wire' | 'data'>('wire');

  return (
    <section
      aria-label="A2UI v1.0 wire protocol inspector"
      className="mt-4 rounded-lg border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-secondary)]"
    >
      <div className="flex items-center justify-between px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono font-semibold text-[var(--ag-primary)]">
            A2UI Wire Inspector
          </span>
          <span className="rounded bg-[var(--ag-background-primary)] px-2 py-0.5 font-mono text-[11px] text-[var(--ag-text-muted)] border border-[var(--ag-border-subtle,#e5e7eb)]">
            {messages.length} frames · {streamSource}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="rounded-md border border-[var(--ag-border-subtle,#d1d5db)] bg-[var(--ag-background-primary)] px-2.5 py-1 text-xs font-medium text-[var(--ag-text-primary)] hover:bg-[var(--ag-background-secondary)] transition-colors"
        >
          {open ? 'Hide Wire JSON' : 'Inspect Wire JSON'}
        </button>
      </div>

      {open ? (
        <div className="border-t border-[var(--ag-border-subtle,#e5e7eb)] p-4 bg-[var(--ag-background-primary)] rounded-b-lg">
          <div className="flex items-center gap-2 mb-3">
            <button
              type="button"
              onClick={() => setActiveTab('wire')}
              aria-pressed={activeTab === 'wire'}
              className={`rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
                activeTab === 'wire'
                  ? 'border-[var(--ag-primary)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]'
                  : 'border-[var(--ag-border-subtle,#d1d5db)] text-[var(--ag-text-secondary)]'
              }`}
            >
              Wire Messages ({messages.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('data')}
              aria-pressed={activeTab === 'data'}
              className={`rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
                activeTab === 'data'
                  ? 'border-[var(--ag-primary)] bg-[var(--ag-primary-background)] text-[var(--ag-primary-text)]'
                  : 'border-[var(--ag-border-subtle,#d1d5db)] text-[var(--ag-text-secondary)]'
              }`}
            >
              Live @path Data Model
            </button>
          </div>

          <pre className="max-h-80 overflow-auto rounded-md border border-[var(--ag-border-subtle,#e5e7eb)] bg-[var(--ag-background-secondary)] p-3 text-xs font-mono text-[var(--ag-text-primary)] leading-relaxed">
            {JSON.stringify(
              activeTab === 'wire' ? messages : liveDataModel ?? {},
              null,
              2
            )}
          </pre>
        </div>
      ) : null}
    </section>
  );
}
