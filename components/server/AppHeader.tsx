import { cookies } from 'next/headers';
import Link from 'next/link';
import { Suspense } from 'react';
import { OverflowSettingsMenu } from '@/components/client/OverflowSettingsMenu';
import { getCatalogGovernance } from '@/lib/catalog';
import {
  DEFAULT_SKIN_ID,
  DEFAULT_THEME_MODE,
  SKIN_COOKIE_NAME,
  THEME_COOKIE_NAME,
  resolveSkin,
  resolveThemeMode,
} from '@/lib/skins';

async function HeaderSettingsSlot() {
  const cookieStore = await cookies();
  const themeMode = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const skin = resolveSkin(cookieStore.get(SKIN_COOKIE_NAME)?.value);

  return (
    <OverflowSettingsMenu
      key={`${themeMode}:${skin.id}`}
      initialThemeMode={themeMode}
      initialSkinId={skin.id}
    />
  );
}

export function AppHeader() {
  const catalog = getCatalogGovernance();

  return (
    <header className="sticky top-0 z-40 h-12 border-b border-[var(--ag-border-subtle,#e5e7eb)] bg-[var(--ag-background-primary)]/95 backdrop-blur">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--ag-text-primary)] hover:opacity-90"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--ag-primary)] text-[11px] font-bold text-[var(--ag-primary-fg,#ffffff)]"
            >
              A2
            </span>
            <span className="truncate">AI Onboarding Desk</span>
          </Link>

          <span className="hidden sm:inline-flex items-center rounded-full border border-[var(--ag-primary-border)] bg-[var(--ag-primary-background)] px-2 py-0.5 text-[11px] font-medium text-[var(--ag-primary-text)]">
            A2UI v{catalog.protocolVersion} · {catalog.componentCount} Components
          </span>
        </div>

        <nav aria-label="Primary navigation" className="flex items-center gap-3">
          <Link
            href="/"
            className="text-xs font-medium text-[var(--ag-text-secondary)] hover:text-[var(--ag-text-primary)] transition-colors"
          >
            Desk
          </Link>

          <Suspense
            fallback={
              <OverflowSettingsMenu
                initialThemeMode={DEFAULT_THEME_MODE}
                initialSkinId={DEFAULT_SKIN_ID}
              />
            }
          >
            <HeaderSettingsSlot />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
