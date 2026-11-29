"use client";

import type { A2uiWireMessage } from "@agnosticui/a2ui-react";
import { ReactBadge } from "agnosticui-core/badge/react";
import { ReactButton } from "agnosticui-core/button/react";
import { ReactDialog } from "agnosticui-core/dialog/react";
import { ReactTab, ReactTabPanel, ReactTabs } from "agnosticui-core/tabs/react";
import { useEffect, useState } from "react";
import type {
  AgentStreamMeta,
  StreamActualSource,
} from "@/app/api/agent/route";

export interface WireSnapshotEventDetail {
  messages: readonly A2uiWireMessage[];
  liveDataModel: unknown;
  streamSource: StreamActualSource | "initial-ssr";
  meta?: AgentStreamMeta | null;
}

export function WireInspectorDialog() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<readonly A2uiWireMessage[]>([]);
  const [liveDataModel, setLiveDataModel] = useState<unknown>({});
  const [streamSource, setStreamSource] = useState<
    StreamActualSource | "initial-ssr"
  >("initial-ssr");
  const [streamMeta, setStreamMeta] = useState<AgentStreamMeta | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    function handleWireSnapshot(event: Event) {
      const detail = (event as CustomEvent<WireSnapshotEventDetail>).detail;
      if (!detail) return;
      setMessages(Array.isArray(detail.messages) ? detail.messages : []);
      setLiveDataModel(detail.liveDataModel ?? {});
      setStreamSource(detail.streamSource ?? "initial-ssr");
      setStreamMeta(detail.meta ?? null);
    }

    window.addEventListener("ag:a2ui-wire-snapshot", handleWireSnapshot);
    return () => {
      window.removeEventListener("ag:a2ui-wire-snapshot", handleWireSnapshot);
    };
  }, []);

  async function handleCopyJson(key: string, payload: unknown) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  const frameCount = messages.length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open A2UI Wire Inspector (${frameCount} frames)`}
        className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) px-2.5 py-1.5 text-xs font-medium text-(--ag-text-secondary) hover:text-(--ag-text-primary) transition-colors"
      >
        <span>Wire Inspector</span>
        <ReactBadge variant={frameCount > 0 ? "info" : "default"} size="sm">
          {frameCount}
        </ReactBadge>
      </button>

      <ReactDialog
        open={open}
        onOpenChange={setOpen}
        heading="A2UI v1.0 Protocol Wire Inspector"
        showCloseButton={true}
      >
        <div className="w-[min(92vw,54rem)] space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--ag-border-subtle) pb-2.5 text-xs text-(--ag-text-muted)">
            <div className="flex flex-wrap items-center gap-2">
              <span>Source:</span>
              <span className="font-mono font-semibold text-(--ag-text-primary)">
                {streamSource}
              </span>
              {streamMeta ? (
                <>
                  <span>·</span>
                  <span>Persona:</span>
                  <span className="font-mono font-semibold text-(--ag-text-primary)">
                    {streamMeta.resolvedPersonaId}
                  </span>
                </>
              ) : null}
            </div>
            {streamMeta ? (
              <span className="font-mono">{streamMeta.latencyMs} ms</span>
            ) : null}
          </div>

          <ReactTabs aria-label="A2UI Wire Inspector Views">
            <ReactTab slot="tab" panel="wire-messages">
              Wire Messages ({frameCount})
            </ReactTab>
            <ReactTab slot="tab" panel="data-model">
              Live @path Data Model
            </ReactTab>
            <ReactTab slot="tab" panel="telemetry-meta">
              Telemetry &amp; Meta
            </ReactTab>

            <ReactTabPanel slot="panel" id="wire-messages">
              <div className="space-y-2.5 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-(--ag-text-secondary)">
                    A2UI v1.0 SSE JSONL Frames
                  </span>
                  <ReactButton
                    size="sm"
                    variant="secondary"
                    onClick={() => handleCopyJson("wire", messages)}
                  >
                    {copiedKey === "wire" ? "Copied ✓" : "Copy Wire JSON"}
                  </ReactButton>
                </div>
                <pre className="max-h-[55vh] overflow-auto rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-3.5 text-xs font-mono text-(--ag-text-primary) leading-relaxed">
                  {JSON.stringify(messages, null, 2)}
                </pre>
              </div>
            </ReactTabPanel>

            <ReactTabPanel slot="panel" id="data-model">
              <div className="space-y-2.5 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-(--ag-text-secondary)">
                    Bound Surface State (@path)
                  </span>
                  <ReactButton
                    size="sm"
                    variant="secondary"
                    onClick={() => handleCopyJson("data", liveDataModel ?? {})}
                  >
                    {copiedKey === "data" ? "Copied ✓" : "Copy Data Model"}
                  </ReactButton>
                </div>
                <pre className="max-h-[55vh] overflow-auto rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-3.5 text-xs font-mono text-(--ag-text-primary) leading-relaxed">
                  {JSON.stringify(liveDataModel ?? {}, null, 2)}
                </pre>
              </div>
            </ReactTabPanel>

            <ReactTabPanel slot="panel" id="telemetry-meta">
              <div className="space-y-3 pt-3">
                {streamMeta ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-(--ag-text-secondary)">
                        Stream Source, Routing &amp; Token Telemetry
                      </span>
                      <ReactButton
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          handleCopyJson("meta", { "ag:meta": streamMeta })
                        }
                      >
                        {copiedKey === "meta" ? "Copied ✓" : "Copy Telemetry"}
                      </ReactButton>
                    </div>
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-2.5">
                        <dt className="text-[11px] text-(--ag-text-muted)">
                          Actual Source
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                          {streamMeta.actualSource}
                        </dd>
                      </div>
                      <div className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-2.5">
                        <dt className="text-[11px] text-(--ag-text-muted)">
                          Model
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary) truncate">
                          {streamMeta.model}
                        </dd>
                      </div>
                      <div className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-2.5">
                        <dt className="text-[11px] text-(--ag-text-muted)">
                          Latency
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                          {streamMeta.latencyMs} ms
                        </dd>
                      </div>
                      <div className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-2.5">
                        <dt className="text-[11px] text-(--ag-text-muted)">
                          Routed Persona
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                          {streamMeta.resolvedPersonaId}
                        </dd>
                      </div>
                      <div className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-2.5">
                        <dt className="text-[11px] text-(--ag-text-muted)">
                          Fallback Reason
                        </dt>
                        <dd className="mt-0.5 font-mono font-semibold text-(--ag-text-primary)">
                          {streamMeta.fallbackReason ?? "none"}
                        </dd>
                      </div>
                      <div className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-2.5">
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
                    <pre className="max-h-56 overflow-auto rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-3.5 text-xs font-mono text-(--ag-text-primary) leading-relaxed">
                      {JSON.stringify({ "ag:meta": streamMeta }, null, 2)}
                    </pre>
                  </>
                ) : (
                  <p className="rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) p-3.5 text-xs text-(--ag-text-muted)">
                    No <code className="font-mono">ag:meta</code> telemetry
                    frame recorded yet (initial SSR render). Stream a persona or
                    preset to inspect live latency, routing, and token usage.
                  </p>
                )}
              </div>
            </ReactTabPanel>
          </ReactTabs>
        </div>
      </ReactDialog>
    </>
  );
}
