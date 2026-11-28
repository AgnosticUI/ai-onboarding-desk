"use client";

import dynamic from "next/dynamic";
import type { ThemeMode } from "@/lib/skins";

const OverflowSettingsMenu = dynamic(
  () =>
    import("@/components/client/OverflowSettingsMenu").then(
      (mod) => mod.OverflowSettingsMenu,
    ),
  {
    ssr: false,
    loading: () => (
      <span
        aria-hidden="true"
        className="inline-flex h-8 w-8 rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary)"
      />
    ),
  },
);

interface OverflowSettingsMountProps {
  initialThemeMode: ThemeMode;
  initialSkinId: string;
}

export function OverflowSettingsMount({
  initialThemeMode,
  initialSkinId,
}: OverflowSettingsMountProps) {
  return (
    <OverflowSettingsMenu
      initialThemeMode={initialThemeMode}
      initialSkinId={initialSkinId}
    />
  );
}
