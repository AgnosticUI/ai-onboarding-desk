import { describe, expect, it } from 'vitest';
import {
  AGNOSTIC_SKINS,
  DEFAULT_SKIN_ID,
  DEFAULT_THEME_MODE,
  getSkinTokenStyles,
  resolveSkin,
  resolveThemeMode,
} from '@/lib/skins';

describe('lib/skins runtime catalog & token generator', () => {
  it('exposes all 29 AgnosticUI skins with unique IDs and distinct light/dark CSS tokens', () => {
    expect(AGNOSTIC_SKINS).toHaveLength(29);

    const ids = new Set(AGNOSTIC_SKINS.map((skin) => skin.id));
    expect(ids.size).toBe(29);

    const obsidian = resolveSkin('obsidian');
    expect(obsidian.light['--ag-primary']).toBe('#27272a');
    expect(obsidian.dark['--ag-primary']).toBe('#3f3f46');
    expect(obsidian.dark['--ag-primary-text']).toBe('#e4e4e7');
  });

  it('falls back safely to Obsidian Ink light defaults on invalid or missing values', () => {
    expect(DEFAULT_SKIN_ID).toBe('obsidian');
    expect(DEFAULT_THEME_MODE).toBe('light');

    expect(resolveSkin('unknown-skin').id).toBe('obsidian');
    expect(resolveSkin(undefined).id).toBe('obsidian');
    expect(resolveThemeMode('sepia')).toBe('light');
    expect(resolveThemeMode('dark')).toBe('dark');
  });

  it('returns valid --ag-primary* inline token dictionaries for light and dark modes', () => {
    const emeraldDark = getSkinTokenStyles('emerald', 'dark');
    expect(emeraldDark['--ag-primary']).toBe('#047857');
    expect(emeraldDark['--ag-primary-text']).toBe('#34d399');
    expect(emeraldDark['--ag-primary-fg']).toBe('#ffffff');
    expect(emeraldDark['--ag-primary-background']).toBe('#064e3b');
  });
});
