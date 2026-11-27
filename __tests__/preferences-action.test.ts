import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SKIN_COOKIE_NAME, THEME_COOKIE_NAME } from '@/lib/skins';

const cookieStoreMock = {
  get: vi.fn(),
  set: vi.fn(),
};

const revalidatePathMock = vi.fn();

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => cookieStoreMock),
}));

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}));

import { updatePreferencesAction } from '@/app/actions/preferences';

describe('app/actions/preferences updatePreferencesAction', () => {
  beforeEach(() => {
    cookieStoreMock.get.mockReset();
    cookieStoreMock.set.mockReset();
    revalidatePathMock.mockReset();
  });

  it('persists valid theme and skin cookies and revalidates the layout', async () => {
    cookieStoreMock.get.mockReturnValue(undefined);

    const result = await updatePreferencesAction({
      themeMode: 'dark',
      skinId: 'emerald',
    });

    expect(result).toEqual({
      themeMode: 'dark',
      skinId: 'emerald',
    });

    expect(cookieStoreMock.set).toHaveBeenCalledWith(
      THEME_COOKIE_NAME,
      'dark',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      })
    );

    expect(cookieStoreMock.set).toHaveBeenCalledWith(
      SKIN_COOKIE_NAME,
      'emerald',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      })
    );

    expect(revalidatePathMock).toHaveBeenCalledWith('/', 'layout');
  });

  it('sanitizes invalid theme/skin values back to safe defaults', async () => {
    cookieStoreMock.get.mockReturnValue(undefined);

    const result = await updatePreferencesAction({
      themeMode: 'hacker-neon',
      skinId: 'unknown-theme',
    });

    expect(result).toEqual({
      themeMode: 'light',
      skinId: 'cobalt',
    });
  });

  it('preserves existing cookie values when only one preference is updated', async () => {
    cookieStoreMock.get.mockImplementation((name: string) => {
      if (name === THEME_COOKIE_NAME) return { value: 'dark' };
      if (name === SKIN_COOKIE_NAME) return { value: 'violet' };
      return undefined;
    });

    const result = await updatePreferencesAction({
      skinId: 'terracotta',
    });

    expect(result).toEqual({
      themeMode: 'dark',
      skinId: 'terracotta',
    });
  });
});
