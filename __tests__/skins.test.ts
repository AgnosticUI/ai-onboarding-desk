import { describe, expect, it } from 'vitest';
import {
  AGNOSTIC_SKINS,
  DEFAULT_SKIN_ID,
  DEFAULT_THEME_MODE,
  getSkinTokenStyles,
  resolveSkin,
  resolveThemeMode,
} from '@/lib/skins';

describe('lib/skins runtime theme & 29-skin registry', () => {
  it('exposes exactly 29 distinct runtime skins with unique IDs and CSS tokens', () => {
    expect(AGNOSTIC_SKINS).toHaveLength(29);

    const uniqueIds = new Set(AGNOSTIC_SKINS.map((skin) => skin.id));
    expect(uniqueIds.size).toBe(29);

    for (const skin of AGNOSTIC_SKINS) {
      expect(skin.light['--ag-primary']).toMatch(/^#[0-9a-f]{6}$/i);
      expect(skin.dark['--ag-primary']).toMatch(/^#[0-9a-f]{6}$/i);
      expect(skin.light['--ag-primary-rgb']).toBeTruthy();
      expect(skin.dark['--ag-primary-rgb']).toBeTruthy();
    }
  });

  it('safely resolves valid and fallback theme modes', () => {
    expect(resolveThemeMode('dark')).toBe('dark');
    expect(resolveThemeMode('light')).toBe('light');
    expect(resolveThemeMode('invalid-mode')).toBe(DEFAULT_THEME_MODE);
    expect(resolveThemeMode(undefined)).toBe(DEFAULT_THEME_MODE);
  });

  it('safely resolves known skins and falls back to cobalt default', () => {
    expect(resolveSkin('emerald').id).toBe('emerald');
    expect(resolveSkin('terracotta').id).toBe('terracotta');
    expect(resolveSkin('non-existent-skin').id).toBe(DEFAULT_SKIN_ID);
    expect(resolveSkin(null).id).toBe(DEFAULT_SKIN_ID);
  });

  it('returns distinct light vs dark CSS custom property maps for active skins', () => {
    const lightTokens = getSkinTokenStyles('violet', 'light');
    const darkTokens = getSkinTokenStyles('violet', 'dark');

    expect(lightTokens['--ag-primary']).toBe('#6d28d9');
    expect(darkTokens['--ag-primary']).toBe('#a78bfa');
    expect(lightTokens['--ag-primary-background']).toBe('#ede9fe');
    expect(darkTokens['--ag-primary-background']).toBe('#4c1d95');
  });
});
