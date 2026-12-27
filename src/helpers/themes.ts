import { getLocalStorage } from './stored-canvas-size';

export const DEFAULT_THEME_ID = 'default';
export const THEMES_KEY = 'paint.themes';

export const THEME_ITEMS = [
  { property: '--canvas', label: 'App background', defaultColor: '#808080' },
  {
    property: '--button-face',
    label: 'Control background',
    defaultColor: '#C0C0C0',
  },
  {
    property: '--button-face-light',
    label: 'Light control face',
    defaultColor: '#DFDFDF',
  },
  { property: '--button-light', label: 'Light edge', defaultColor: '#FFFFFF' },
  { property: '--button-dark', label: 'Shadow edge', defaultColor: '#808080' },
  {
    property: '--button-darker',
    label: 'Deep shadow',
    defaultColor: '#000000',
  },
  { property: '--button-text', label: 'Text', defaultColor: '#000000' },
  {
    property: '--disabled-text',
    label: 'Disabled text',
    defaultColor: '#808080',
  },
  { property: '--highlight', label: 'Selection', defaultColor: '#000080' },
  {
    property: '--highlight-text',
    label: 'Selection text',
    defaultColor: '#FFFFFF',
  },
] as const;

export type ThemeProperty = (typeof THEME_ITEMS)[number]['property'];
export type ThemeColors = Partial<Record<ThemeProperty, string>>;

export interface Theme {
  id: string;
  name: string;
  colors: ThemeColors;
}

export interface ThemeSettings {
  activeId: string;
  themes: Theme[];
}

export const BUILTIN_DARK_THEME: Theme = {
  id: 'dark',
  name: 'Dark',
  colors: {
    '--canvas': '#202124',
    '--button-face': '#2B2D31',
    '--button-face-light': '#393C42',
    '--button-light': '#52565E',
    '--button-dark': '#16181B',
    '--button-darker': '#08090A',
    '--button-text': '#F1F3F4',
    '--disabled-text': '#82868C',
    '--highlight': '#315B9A',
    '--highlight-text': '#FFFFFF',
  },
};

const DEFAULT_SETTINGS: ThemeSettings = {
  activeId: DEFAULT_THEME_ID,
  themes: [],
};

export function getThemeSettings(
  storage: Storage | null = getLocalStorage(),
): ThemeSettings {
  try {
    const stored: unknown = JSON.parse(storage?.getItem(THEMES_KEY) ?? '');
    if (typeof stored !== 'object' || stored === null) {
      return { ...DEFAULT_SETTINGS, themes: [BUILTIN_DARK_THEME] };
    }
    const record = stored as Record<string, unknown>;
    const themes = Array.isArray(record.themes)
      ? record.themes.map(readTheme).filter((theme): theme is Theme => !!theme)
      : [];
    if (!themes.some(({ id }) => id === BUILTIN_DARK_THEME.id)) {
      themes.unshift(BUILTIN_DARK_THEME);
    }
    const activeId =
      typeof record.activeId === 'string' &&
      (record.activeId === DEFAULT_THEME_ID ||
        themes.some(({ id }) => id === record.activeId))
        ? record.activeId
        : DEFAULT_THEME_ID;
    return { activeId, themes };
  } catch {
    return { ...DEFAULT_SETTINGS, themes: [BUILTIN_DARK_THEME] };
  }
}

export function storeThemeSettings(
  settings: ThemeSettings,
  storage: Storage | null = getLocalStorage(),
): void {
  try {
    storage?.setItem(THEMES_KEY, JSON.stringify(settings));
  } catch {
    // The storage is full or not allowed: the themes are not remembered.
  }
}

export function getTheme(
  settings: ThemeSettings,
  id: string,
): Theme | undefined {
  return settings.themes.find((theme) => theme.id === id);
}

export function defaultThemeColors(): Record<ThemeProperty, string> {
  return Object.fromEntries(
    THEME_ITEMS.map(({ property, defaultColor }) => [property, defaultColor]),
  ) as Record<ThemeProperty, string>;
}

export function getThemeColors(theme?: Theme): Record<ThemeProperty, string> {
  const colors = defaultThemeColors();
  if (theme) {
    for (const { property } of THEME_ITEMS) {
      const color = theme.colors[property];
      if (color) colors[property] = color;
    }
  }
  return colors;
}

export function applyTheme(host: HTMLElement, theme?: Theme): void {
  const colors = theme ? getThemeColors(theme) : undefined;
  for (const { property } of THEME_ITEMS) {
    if (colors) {
      host.style.setProperty(property, colors[property]);
    } else {
      host.style.removeProperty(property);
    }
  }
}

export function applyStoredTheme(host: HTMLElement): void {
  const settings = getThemeSettings();
  const theme = getTheme(settings, settings.activeId);
  applyTheme(host, theme);
}

function readTheme(value: unknown): Theme | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    !record.id ||
    typeof record.name !== 'string' ||
    !record.name.trim() ||
    typeof record.colors !== 'object' ||
    record.colors === null
  ) {
    return undefined;
  }
  const source = record.colors as Record<string, unknown>;
  const colors: ThemeColors = {};
  for (const { property } of THEME_ITEMS) {
    const color = source[property];
    if (isColor(color)) colors[property] = color;
  }
  return { id: record.id, name: record.name.trim().slice(0, 40), colors };
}

function isColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
}
