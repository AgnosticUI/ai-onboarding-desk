import { SKIN_SEEDS, type SkinGroup, type ThemeMode } from '@/lib/skins-data';

export type { SkinGroup, ThemeMode };

export interface AgnosticSkinDefinition {
  readonly id: string;
  readonly label: string;
  readonly group: SkinGroup;
  readonly swatch: string;
  readonly light: Readonly<Record<string, string>>;
  readonly dark: Readonly<Record<string, string>>;
}

export const THEME_COOKIE_NAME = 'ag_onboarding_theme';
export const SKIN_COOKIE_NAME = 'ag_onboarding_skin';
export const DEFAULT_THEME_MODE: ThemeMode = 'light';
export const DEFAULT_SKIN_ID = 'cobalt';


export const AGNOSTIC_SKINS: readonly AgnosticSkinDefinition[] = Object.freeze(
  SKIN_SEEDS.map((seed) =>
    Object.freeze({
      id: seed.id,
      label: seed.label,
      group: seed.group,
      swatch: seed.primaryLight,
      light: Object.freeze({
        '--ag-primary': seed.primaryLight,
        '--ag-primary-dark': seed.deepLight,
        '--ag-primary-background': seed.tintLight,
        '--ag-primary-text': seed.primaryLight,
        '--ag-primary-border': seed.primaryLight,
        '--ag-primary-fg': '#ffffff',
        '--ag-primary-rgb': seed.rgbLight,
      }),
      dark: Object.freeze({
        '--ag-primary': seed.deepDark,
        '--ag-primary-dark': seed.tintDark,
        '--ag-primary-background': seed.tintDark,
        '--ag-primary-text': seed.primaryDarkMode,
        '--ag-primary-border': seed.primaryDarkMode,
        '--ag-primary-fg': '#ffffff',
        '--ag-primary-rgb': seed.rgbDarkMode,
      }),
    })
  )
);

const SKIN_MAP = new Map<string, AgnosticSkinDefinition>(
  AGNOSTIC_SKINS.map((skin) => [skin.id, skin])
);

export function resolveThemeMode(raw: string | undefined | null): ThemeMode {
  return raw === 'dark' ? 'dark' : DEFAULT_THEME_MODE;
}

export function resolveSkin(rawId: string | undefined | null): AgnosticSkinDefinition {
  if (rawId && SKIN_MAP.has(rawId)) {
    return SKIN_MAP.get(rawId)!;
  }
  return SKIN_MAP.get(DEFAULT_SKIN_ID)!;
}

export function getSkinTokenStyles(
  skinId: string | undefined | null,
  themeMode: ThemeMode
): Record<string, string> {
  const skin = resolveSkin(skinId);
  return { ...(themeMode === 'dark' ? skin.dark : skin.light) };
}

function serializeDeclarations(vars: Readonly<Record<string, string>>): string {
  return Object.entries(vars)
    .map(([key, value]) => `${key}: ${value};`)
    .join(' ');
}

/**
 * Generates a theme-responsive CSS rule block for the active skin so both
 * SSR (`data-theme` on `<html>`) and dynamic browser theme emulation
 * (`html[data-theme="dark"]`) switch light and dark skin tokens cleanly.
 */
export function getSkinThemeCss(skinId: string | undefined | null): string {
  const skin = resolveSkin(skinId);
  const lightVars = serializeDeclarations(skin.light);
  const darkVars = serializeDeclarations(skin.dark);

  return [
    `html[data-skin="${skin.id}"] { ${lightVars} }`,
    `html[data-theme="dark"][data-skin="${skin.id}"] { ${darkVars} }`,
  ].join('\n');
}
