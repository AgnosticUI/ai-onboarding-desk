"use client";

import dynamic from "next/dynamic";

const WireInspectorDialog = dynamic(
  () =>
    import("./WireInspectorDialog").then((mod) => mod.WireInspectorDialog),
  {
    ssr: false,
    loading: () => (
      <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
        Wire Inspector · 0 frames
      </span>
    ),
  }
);

export function WireInspectorDialogMount() {
  return <WireInspectorDialog />;
}
