"use client";

import { useEffect } from "react";
import type { ThemeMode } from "@/lib/skins";

interface ThemeHtmlSyncProps {
  themeMode: ThemeMode;
  skinId: string;
}

export function ThemeHtmlSync({ themeMode, skinId }: ThemeHtmlSyncProps) {
  useEffect(() => {
    const html = document.documentElement;
    if (themeMode === "dark") {
      html.setAttribute("data-theme", "dark");
    } else {
      html.removeAttribute("data-theme");
    }
    html.setAttribute("data-skin", skinId);
  }, [themeMode, skinId]);

  return null;
}
