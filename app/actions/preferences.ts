'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import {
  SKIN_COOKIE_NAME,
  THEME_COOKIE_NAME,
  resolveSkin,
  resolveThemeMode,
  type ThemeMode,
} from '@/lib/skins';

export interface PreferenceUpdateResult {
  themeMode: ThemeMode;
  skinId: string;
}

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/**
 * Validates and persists user theme (`light` | `dark`) and AgnosticUI skin
 * preferences into HTTP cookies, then revalidates the root layout shell.
 */
export async function updatePreferencesAction(input: {
  themeMode?: string;
  skinId?: string;
}): Promise<PreferenceUpdateResult> {
  const cookieStore = await cookies();

  const currentTheme = resolveThemeMode(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const currentSkin = resolveSkin(cookieStore.get(SKIN_COOKIE_NAME)?.value);

  const nextTheme =
    input.themeMode !== undefined ? resolveThemeMode(input.themeMode) : currentTheme;
  const nextSkin =
    input.skinId !== undefined ? resolveSkin(input.skinId) : currentSkin;

  const cookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: COOKIE_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === 'production',
  };

  cookieStore.set(THEME_COOKIE_NAME, nextTheme, cookieOptions);
  cookieStore.set(SKIN_COOKIE_NAME, nextSkin.id, cookieOptions);

  revalidatePath('/', 'layout');

  return {
    themeMode: nextTheme,
    skinId: nextSkin.id,
  };
}
