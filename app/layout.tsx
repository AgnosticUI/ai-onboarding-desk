import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { cookies } from 'next/headers';
import { Suspense, type CSSProperties } from 'react';
import { AppHeader } from '@/components/server/AppHeader';
import {
  DEFAULT_SKIN_ID,
  DEFAULT_THEME_MODE,
  SKIN_COOKIE_NAME,
  THEME_COOKIE_NAME,
  getSkinTokenStyles,
  resolveSkin,
  resolveThemeMode,
} from '@/lib/skins';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'AI Onboarding Desk · AgnosticUI + A2UI v1.0',
  description:
    'Generative Day-1 onboarding workbench powered by Next.js 16, React 19, Vercel AI SDK, and AgnosticUI A2UI v1.0.',
};

/**
 * Dynamic request-time shell that reads the user's saved theme (`light` | `dark`)
 * and AgnosticUI runtime skin from HTTP cookies on the server.
 *
 * Injecting `data-theme` and inline `--ag-primary*` CSS custom properties during SSR
 * guarantees zero theme/skin flash (FOUC) when Light-DOM `ag-*` Web Components mount.
 * Isolated behind `<Suspense>` in `RootLayout` so `cookies()` never blocks static
 * shell prerendering under Next.js 16 `cacheComponents: true`.
 */
async function PersonalizedShell({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const themeMode = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const skin = resolveSkin(cookieStore.get(SKIN_COOKIE_NAME)?.value);
  const tokenStyles = getSkinTokenStyles(skin.id, themeMode) as CSSProperties;

  return (
    <div
      data-theme={themeMode}
      data-skin={skin.id}
      style={tokenStyles}
      className="min-h-screen flex flex-col bg-[var(--ag-background-primary)] text-[var(--ag-text-primary)] transition-colors duration-150"
    >
      <AppHeader />
      {children}
    </div>
  );
}

/**
 * Deterministic prerender fallback used by `<Suspense>` while the static shell is
 * generated at build time or before request-time cookies resolve.
 *
 * Applies the default Cobalt Light `--ag-*` custom properties so the initial
 * prerendered HTML frame has identical layout geometry and valid token values.
 */
function StaticShellFallback({ children }: { children: React.ReactNode }) {
  const fallbackTokens = getSkinTokenStyles(
    DEFAULT_SKIN_ID,
    DEFAULT_THEME_MODE
  ) as CSSProperties;

  return (
    <div
      data-theme={DEFAULT_THEME_MODE}
      data-skin={DEFAULT_SKIN_ID}
      style={fallbackTokens}
      className="min-h-screen flex flex-col bg-[var(--ag-background-primary)] text-[var(--ag-text-primary)]"
    >
      <AppHeader />
      {children}
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense fallback={<StaticShellFallback>{children}</StaticShellFallback>}>
          <PersonalizedShell>{children}</PersonalizedShell>
        </Suspense>
      </body>
    </html>
  );
}
