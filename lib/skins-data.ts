export type ThemeMode = 'light' | 'dark';

export type SkinGroup =
  | 'Core'
  | 'Oceanic & Sky'
  | 'Botanical & Earth'
  | 'Warm & Sunset'
  | 'Vibrant & Studio';

export interface SkinSeed {
  readonly id: string;
  readonly label: string;
  readonly group: SkinGroup;
  readonly primaryLight: string;
  readonly primaryDarkMode: string;
  readonly rgbLight: string;
  readonly rgbDarkMode: string;
  readonly tintLight: string;
  readonly tintDark: string;
  readonly deepLight: string;
  readonly deepDark: string;
}

export const SKIN_SEEDS: readonly SkinSeed[] = [
  { id: 'cobalt', label: 'Cobalt Default', group: 'Core', primaryLight: '#0550ae', primaryDarkMode: '#388bfd', rgbLight: '5, 80, 174', rgbDarkMode: '56, 139, 253', tintLight: '#ddf4ff', tintDark: '#051d4d', deepLight: '#0a3069', deepDark: '#1158c7' },
  { id: 'slate', label: 'Enterprise Slate', group: 'Core', primaryLight: '#334155', primaryDarkMode: '#94a3b8', rgbLight: '51, 65, 85', rgbDarkMode: '148, 163, 184', tintLight: '#f1f5f9', tintDark: '#1e293b', deepLight: '#1e293b', deepDark: '#64748b' },
  { id: 'graphite', label: 'Graphite Mono', group: 'Core', primaryLight: '#1f2328', primaryDarkMode: '#d1d7e0', rgbLight: '31, 35, 40', rgbDarkMode: '209, 215, 224', tintLight: '#f3f4f6', tintDark: '#212730', deepLight: '#111827', deepDark: '#9ea5af' },
  { id: 'indigo', label: 'Indigo Pulse', group: 'Core', primaryLight: '#4338ca', primaryDarkMode: '#818cf8', rgbLight: '67, 56, 202', rgbDarkMode: '129, 140, 248', tintLight: '#eef2ff', tintDark: '#1e1b4b', deepLight: '#312e81', deepDark: '#6366f1' },
  { id: 'steel', label: 'Steel Blueprint', group: 'Core', primaryLight: '#1d4ed8', primaryDarkMode: '#60a5fa', rgbLight: '29, 78, 216', rgbDarkMode: '96, 165, 250', tintLight: '#dbeafe', tintDark: '#172554', deepLight: '#1e3a8a', deepDark: '#3b82f6' },
  { id: 'obsidian', label: 'Obsidian Ink', group: 'Core', primaryLight: '#27272a', primaryDarkMode: '#e4e4e7', rgbLight: '39, 39, 42', rgbDarkMode: '228, 228, 231', tintLight: '#f4f4f5', tintDark: '#18181b', deepLight: '#18181b', deepDark: '#a1a1aa' },
  { id: 'cerulean', label: 'Cerulean Sky', group: 'Oceanic & Sky', primaryLight: '#0284c7', primaryDarkMode: '#38bdf8', rgbLight: '2, 132, 199', rgbDarkMode: '56, 189, 248', tintLight: '#e0f2fe', tintDark: '#0c4a6e', deepLight: '#0369a1', deepDark: '#0ea5e9' },
  { id: 'teal', label: 'Harbor Teal', group: 'Oceanic & Sky', primaryLight: '#0f766e', primaryDarkMode: '#2dd4bf', rgbLight: '15, 118, 110', rgbDarkMode: '45, 212, 191', tintLight: '#ccfbf1', tintDark: '#134e4a', deepLight: '#115e59', deepDark: '#14b8a6' },
  { id: 'cyan', label: 'Arctic Cyan', group: 'Oceanic & Sky', primaryLight: '#0e7490', primaryDarkMode: '#22d3ee', rgbLight: '14, 116, 144', rgbDarkMode: '34, 211, 238', tintLight: '#cffafe', tintDark: '#164e63', deepLight: '#155e75', deepDark: '#06b6d4' },
  { id: 'sapphire', label: 'Deep Sapphire', group: 'Oceanic & Sky', primaryLight: '#1e40af', primaryDarkMode: '#93c5fd', rgbLight: '30, 64, 175', rgbDarkMode: '147, 197, 253', tintLight: '#eff6ff', tintDark: '#1e3a8a', deepLight: '#1e3a8a', deepDark: '#60a5fa' },
  { id: 'lagoon', label: 'Lagoon Mist', group: 'Oceanic & Sky', primaryLight: '#0d9488', primaryDarkMode: '#5eead4', rgbLight: '13, 148, 136', rgbDarkMode: '94, 234, 212', tintLight: '#f0fdfa', tintDark: '#115e59', deepLight: '#0f766e', deepDark: '#2dd4bf' },
  { id: 'nordic', label: 'Nordic Fjord', group: 'Oceanic & Sky', primaryLight: '#2b5b84', primaryDarkMode: '#7eb6e2', rgbLight: '43, 91, 132', rgbDarkMode: '126, 182, 226', tintLight: '#e6f0f8', tintDark: '#163047', deepLight: '#1e405e', deepDark: '#569cd6' },
  { id: 'emerald', label: 'Emerald Grove', group: 'Botanical & Earth', primaryLight: '#047857', primaryDarkMode: '#34d399', rgbLight: '4, 120, 87', rgbDarkMode: '52, 211, 153', tintLight: '#d1fae5', tintDark: '#064e3b', deepLight: '#065f46', deepDark: '#10b981' },
  { id: 'forest', label: 'Forest Pine', group: 'Botanical & Earth', primaryLight: '#15803d', primaryDarkMode: '#4ade80', rgbLight: '21, 128, 61', rgbDarkMode: '74, 222, 128', tintLight: '#dcfce7', tintDark: '#14532d', deepLight: '#166534', deepDark: '#22c55e' },
  { id: 'sage', label: 'Botanical Sage', group: 'Botanical & Earth', primaryLight: '#3f6212', primaryDarkMode: '#a3e635', rgbLight: '63, 98, 18', rgbDarkMode: '163, 230, 53', tintLight: '#ecfccb', tintDark: '#365314', deepLight: '#365314', deepDark: '#84cc16' },
  { id: 'olive', label: 'Olive Terrarium', group: 'Botanical & Earth', primaryLight: '#4d7c0f', primaryDarkMode: '#bef264', rgbLight: '77, 124, 15', rgbDarkMode: '190, 242, 100', tintLight: '#f7fee7', tintDark: '#365314', deepLight: '#3f6212', deepDark: '#a3e635' },
  { id: 'mint', label: 'Alpine Mint', group: 'Botanical & Earth', primaryLight: '#059669', primaryDarkMode: '#6ee7b7', rgbLight: '5, 150, 105', rgbDarkMode: '110, 231, 183', tintLight: '#ecfdf5', tintDark: '#065f46', deepLight: '#047857', deepDark: '#34d399' },
  { id: 'moss', label: 'Cedar Moss', group: 'Botanical & Earth', primaryLight: '#2f5d50', primaryDarkMode: '#7cc4b0', rgbLight: '47, 93, 80', rgbDarkMode: '124, 196, 176', tintLight: '#e7f3ef', tintDark: '#19362e', deepLight: '#214239', deepDark: '#52a38d' },
  { id: 'amber', label: 'Amber Gold', group: 'Warm & Sunset', primaryLight: '#b45309', primaryDarkMode: '#fbbf24', rgbLight: '180, 83, 9', rgbDarkMode: '251, 191, 36', tintLight: '#fef3c7', tintDark: '#78350f', deepLight: '#92400e', deepDark: '#f59e0b' },
  { id: 'terracotta', label: 'Terracotta Clay', group: 'Warm & Sunset', primaryLight: '#c2410c', primaryDarkMode: '#fb923c', rgbLight: '194, 65, 12', rgbDarkMode: '251, 146, 60', tintLight: '#ffedd5', tintDark: '#7c2d12', deepLight: '#9a3412', deepDark: '#f97316' },
  { id: 'coral', label: 'Coral Reef', group: 'Warm & Sunset', primaryLight: '#cf462d', primaryDarkMode: '#f78166', rgbLight: '207, 70, 45', rgbDarkMode: '247, 129, 102', tintLight: '#ffddd2', tintDark: '#640d04', deepLight: '#ac3220', deepDark: '#ea6045' },
  { id: 'crimson', label: 'Crimson Studio', group: 'Warm & Sunset', primaryLight: '#be123c', primaryDarkMode: '#fb7185', rgbLight: '190, 18, 60', rgbDarkMode: '251, 113, 133', tintLight: '#ffe4e6', tintDark: '#881337', deepLight: '#9f1239', deepDark: '#f43f5e' },
  { id: 'ochre', label: 'Desert Ochre', group: 'Warm & Sunset', primaryLight: '#a16207', primaryDarkMode: '#facc15', rgbLight: '161, 98, 7', rgbDarkMode: '250, 204, 21', tintLight: '#fef9c3', tintDark: '#713f12', deepLight: '#854d0e', deepDark: '#eab308' },
  { id: 'sienna', label: 'Burnt Sienna', group: 'Warm & Sunset', primaryLight: '#9a3412', primaryDarkMode: '#fdba74', rgbLight: '154, 52, 18', rgbDarkMode: '253, 186, 116', tintLight: '#fff7ed', tintDark: '#431407', deepLight: '#7c2d12', deepDark: '#fb923c' },
  { id: 'violet', label: 'Royal Violet', group: 'Vibrant & Studio', primaryLight: '#6d28d9', primaryDarkMode: '#a78bfa', rgbLight: '109, 40, 217', rgbDarkMode: '167, 139, 250', tintLight: '#ede9fe', tintDark: '#4c1d95', deepLight: '#5b21b6', deepDark: '#8b5cf6' },
  { id: 'purple', label: 'Electric Plum', group: 'Vibrant & Studio', primaryLight: '#7e22ce', primaryDarkMode: '#c084fc', rgbLight: '126, 34, 206', rgbDarkMode: '192, 132, 252', tintLight: '#f3e8ff', tintDark: '#581c87', deepLight: '#6b21a8', deepDark: '#a855f7' },
  { id: 'fuchsia', label: 'Fuchsia Neon', group: 'Vibrant & Studio', primaryLight: '#a21caf', primaryDarkMode: '#e879f9', rgbLight: '162, 28, 175', rgbDarkMode: '232, 121, 249', tintLight: '#fae8ff', tintDark: '#701a75', deepLight: '#86198f', deepDark: '#d946ef' },
  { id: 'rose', label: 'Rose Quartz', group: 'Vibrant & Studio', primaryLight: '#be185d', primaryDarkMode: '#f472b6', rgbLight: '190, 24, 93', rgbDarkMode: '244, 114, 182', tintLight: '#fce7f3', tintDark: '#831843', deepLight: '#9d174d', deepDark: '#ec4899' },
  { id: 'plum', label: 'Velvet Aubergine', group: 'Vibrant & Studio', primaryLight: '#581c87', primaryDarkMode: '#d8b4fe', rgbLight: '88, 28, 135', rgbDarkMode: '216, 180, 254', tintLight: '#faf5ff', tintDark: '#3b0764', deepLight: '#4c1d95', deepDark: '#c084fc' },
];
