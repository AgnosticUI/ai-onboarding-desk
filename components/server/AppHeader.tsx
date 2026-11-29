import Link from "next/link";
import { OverflowSettingsMount } from "@/components/client/OverflowSettingsMount";
import { WireInspectorDialogMount } from "@/components/client/WireInspectorDialogMount";
import type { ThemeMode } from "@/lib/skins";

interface AppHeaderProps {
  themeMode: ThemeMode;
  skinId: string;
}

const AGNOSTIC_A2UI_DOCS_URL = "https://agnosticui.com";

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
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
                  AI Onboarding Desk
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full border border-(--ag-primary-border) bg-(--ag-primary-background) px-2 py-0.5 text-[11px] font-medium text-(--ag-primary-text)">
                  @agnosticui/a2ui-react
                </span>
              </div>
              <p className="hidden md:block text-xs text-(--ag-text-muted) truncate">
                A2UI v1.0 · ElementInternals FACE · Next.js 16 W.I.R.E.
              </p>
            </div>
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-2 sm:gap-3"
        >
          <a
            href={AGNOSTIC_A2UI_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center rounded-md border border-(--ag-border-subtle) bg-(--ag-background-secondary) px-2.5 py-1.5 text-xs font-medium text-(--ag-text-secondary) hover:text-(--ag-text-primary)"
          >
            AgnosticUI A2UI Docs &#8599;
          </a>

          <WireInspectorDialogMount />

          <Link
            href="/#audit-ledger"
            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-(--ag-text-secondary) hover:bg-(--ag-background-secondary) hover:text-(--ag-text-primary)"
          >
            Audit Ledger
          </Link>

          <OverflowSettingsMount
            initialThemeMode={themeMode}
            initialSkinId={skinId}
          />
        </nav>
      </div>
    </header>
  );
}
