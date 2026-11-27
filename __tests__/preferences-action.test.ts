import { beforeEach, describe, expect, it, vi } from 'vitest';

const cookieStore = new Map<string, string>();
const revalidatePathMock = vi.fn();

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
  }),
}));

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

import { updatePreferencesAction } from '@/app/actions/preferences';
import {
  DEFAULT_SKIN_ID,
  DEFAULT_THEME_MODE,
  SKIN_COOKIE_NAME,
  THEME_COOKIE_NAME,
} from '@/lib/skins';

describe('app/actions/preferences updatePreferencesAction', () => {
  beforeEach(() => {
    cookieStore.clear();
    revalidatePathMock.mockReset();
  });

  it('persists valid theme and skin cookies and revalidates the layout', async () => {
    const result = await updatePreferencesAction({
      themeMode: 'dark',
      skinId: 'emerald',
    });

    expect(result).toEqual({
      themeMode: 'dark',
      skinId: 'emerald',
    });
    expect(cookieStore.get(THEME_COOKIE_NAME)).toBe('dark');
    expect(cookieStore.get(SKIN_COOKIE_NAME)).toBe('emerald');
    expect(revalidatePathMock).toHaveBeenCalledWith('/', 'layout');
  });

  it('sanitizes invalid theme/skin values back to safe defaults', async () => {
    const result = await updatePreferencesAction({
      themeMode: 'neon-mode' as 'light',
      skinId: 'not-a-real-skin',
    });

    expect(result).toEqual({
      themeMode: DEFAULT_THEME_MODE,
      skinId: DEFAULT_SKIN_ID,
    });
    expect(cookieStore.get(THEME_COOKIE_NAME)).toBe(DEFAULT_THEME_MODE);
    expect(cookieStore.get(SKIN_COOKIE_NAME)).toBe(DEFAULT_SKIN_ID);
  });

  it('preserves existing cookie values when only one preference is updated', async () => {
    cookieStore.set(THEME_COOKIE_NAME, 'dark');
    cookieStore.set(SKIN_COOKIE_NAME, 'violet');

    const result = await updatePreferencesAction({
      skinId: 'coral',
    });

    expect(result).toEqual({
      themeMode: 'dark',
      skinId: 'coral',
    });
  });
});
