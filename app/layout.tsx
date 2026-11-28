import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import { Suspense, type CSSProperties } from "react";
import { AppHeader } from "@/components/server/AppHeader";
import {
  DEFAULT_SKIN_ID,
  DEFAULT_THEME_MODE,
  SKIN_COOKIE_NAME,
  THEME_COOKIE_NAME,
  getSkinTokenStyles,
  resolveSkin,
  resolveThemeMode,
} from "@/lib/skins";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Onboarding Desk · AgnosticUI + A2UI v1.0",
  description:
    "Generative Day-1 onboarding workbench powered by Next.js 16, React 19, Vercel AI SDK, and AgnosticUI A2UI v1.0.",
};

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
      className="min-h-screen flex flex-col bg-(--ag-background-primary) text-(--ag-text-primary) transition-colors duration-150"
    >
      <AppHeader themeMode={themeMode} skinId={skin.id} />
      {children}
    </div>
  );
}

function StaticShellFallback({ children }: { children: React.ReactNode }) {
  const fallbackTokens = getSkinTokenStyles(
    DEFAULT_SKIN_ID,
    DEFAULT_THEME_MODE,
  ) as CSSProperties;

  return (
    <div
      data-theme={DEFAULT_THEME_MODE}
      data-skin={DEFAULT_SKIN_ID}
      style={fallbackTokens}
      className="min-h-screen flex flex-col bg-(--ag-background-primary) text-(--ag-text-primary)"
    >
      <AppHeader themeMode={DEFAULT_THEME_MODE} skinId={DEFAULT_SKIN_ID} />
      {children}
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense
          fallback={<StaticShellFallback>{children}</StaticShellFallback>}
        >
          <PersonalizedShell>{children}</PersonalizedShell>
        </Suspense>
      </body>
    </html>
  );
}
