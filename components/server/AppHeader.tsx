import Link from "next/link";
import { OverflowSettingsMount } from "@/components/client/OverflowSettingsMount";
import { WireInspectorDialogMount } from "@/components/client/WireInspectorDialogMount";
import type { ThemeMode } from "@/lib/skins";

interface AppHeaderProps {
  themeMode: ThemeMode;
  skinId: string;
}

export function AppHeader({ themeMode, skinId }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-(--ag-border-subtle) bg-(--ag-background-primary)/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-(--ag-text-primary) hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-(--ag-primary-border) rounded"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-(--ag-primary) text-xs font-bold tracking-tight text-(--ag-primary-fg)"
            >
              A2
            </span>
            <span className="truncate text-sm font-semibold leading-none tracking-tight sm:text-base">
              AI Onboarding Desk
            </span>
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-2 sm:gap-3"
        >
          <WireInspectorDialogMount />

          <OverflowSettingsMount
            initialThemeMode={themeMode}
            initialSkinId={skinId}
          />
        </nav>
      </div>
    </header>
  );
}
