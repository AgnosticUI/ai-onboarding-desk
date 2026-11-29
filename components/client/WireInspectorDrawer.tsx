"use client";

import type { A2uiWireMessage } from "@agnosticui/a2ui-react";
import { useState } from "react";
import type {
  AgentStreamMeta,
  StreamActualSource,
} from "@/app/api/agent/route";

interface WireInspectorDrawerProps {
  messages: readonly A2uiWireMessage[];
  liveDataModel: unknown;
  streamSource: StreamActualSource | "initial-ssr";
  streamMeta?: AgentStreamMeta | null;
}

export function WireInspectorDrawer({
  messages,
  liveDataModel,
  streamSource,
  streamMeta = null,
}: WireInspectorDrawerProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"wire" | "data" | "meta">("wire");

  return (
    <section
      aria-label="A2UI v1.0 wire protocol inspector"
      className="mt-4 rounded-lg border border-(--ag-border-subtle,#d1d5db) bg-(--ag-background-secondary)"
    >
      <div className="flex items-center justify-between px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-semibold text-[var(--ag-text-primary)]">
            A2UI Wire Inspector
          </span>
          <span className="rounded bg-(--ag-background-primary) px-2 py-0.5 font-mono text-[11px] text-(--ag-text-muted) border border-(--ag-border-subtle,#e5e7eb)">
            {messages.length} frames · {streamSource}
            {streamMeta ? ` · ${streamMeta.latencyMs}ms` : ""}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="cursor-pointer rounded-md border border-(--ag-border-subtle,#d1d5db) bg-(--ag-background-primary) px-2.5 py-1 text-xs font-medium text-(--ag-text-primary) hover:bg-(--ag-background-secondary) transition-colors"
        >
          {open ? "Hide Wire JSON" : "Inspect Wire JSON"}
        </button>
      </div>

      {open ? (
        <div className="border-t border-(--ag-border-subtle,#e5e7eb) p-4 bg-(--ag-background-primary) rounded-b-lg">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <button
              type="button"
              onClick={() => setActiveTab("wire")}
              aria-pressed={activeTab === "wire"}
              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
                activeTab === "wire"
                  ? "border-(--ag-primary) bg-(--ag-primary-background) text-(--ag-primary-text)"
                  : "border-(--ag-border-subtle,#d1d5db) text-(--ag-text-secondary)"
              }`}
            >
              Wire Messages ({messages.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("data")}
              aria-pressed={activeTab === "data"}
              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
                activeTab === "data"
                  ? "border-(--ag-primary) bg-(--ag-primary-background) text-(--ag-primary-text)"
                  : "border-(--ag-border-subtle,#d1d5db) text-(--ag-text-secondary)"
              }`}
            >
              Live @path Data Model
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("meta")}
              aria-pressed={activeTab === "meta"}
              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
                activeTab === "meta"
                  ? "border-(--ag-primary) bg-(--ag-primary-background) text-(--ag-primary-text)"
                  : "border-(--ag-border-subtle,#d1d5db) text-(--ag-text-secondary)"
              }`}
            >
              Telemetry &amp; Meta
            </button>
          </div>

          {activeTab === "meta" ? (
            streamMeta ? (
              <div className="space-y-3">
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-2.5">
                    <dt className="text-[11px] text-(--ag-text-muted)">
                      Actual Source
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                      {streamMeta.actualSource}
                    </dd>
                  </div>
                  <div className="rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-2.5">
                    <dt className="text-[11px] text-(--ag-text-muted)">Model</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary) truncate">
                      {streamMeta.model}
                    </dd>
                  </div>
                  <div className="rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-2.5">
                    <dt className="text-[11px] text-(--ag-text-muted)">
                      Latency
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                      {streamMeta.latencyMs} ms
                    </dd>
                  </div>
                  <div className="rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-2.5">
                    <dt className="text-[11px] text-(--ag-text-muted)">
                      Routed Persona
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                      {streamMeta.resolvedPersonaId}
                    </dd>
                  </div>
                  <div className="rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-2.5">
                    <dt className="text-[11px] text-(--ag-text-muted)">
                      Fallback Reason
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                      {streamMeta.fallbackReason ?? "none"}
                    </dd>
                  </div>
                  <div className="rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-2.5">
                    <dt className="text-[11px] text-(--ag-text-muted)">
                      Token Usage
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                      {streamMeta.tokenUsage
                        ? `${streamMeta.tokenUsage.promptTokens} in / ${streamMeta.tokenUsage.completionTokens} out`
                        : "n/a (built-in)"}
                    </dd>
                  </div>
                </dl>
                <pre className="max-h-56 overflow-auto rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-3 text-xs font-mono text-(--ag-text-primary) leading-relaxed">
                  {JSON.stringify({ "ag:meta": streamMeta }, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-3 text-xs text-(--ag-text-muted)">
                No <code className="font-mono">ag:meta</code> telemetry frame
                recorded yet (initial SSR render). Stream a persona or preset to
                inspect live latency, routing, and token usage.
              </p>
            )
          ) : (
            <pre className="max-h-80 overflow-auto rounded-md border border-(--ag-border-subtle,#e5e7eb) bg-(--ag-background-secondary) p-3 text-xs font-mono text-(--ag-text-primary) leading-relaxed">
              {JSON.stringify(
                activeTab === "wire" ? messages : (liveDataModel ?? {}),
                null,
                2,
              )}
            </pre>
          )}
        </div>
      ) : null}
    </section>
  );
}
