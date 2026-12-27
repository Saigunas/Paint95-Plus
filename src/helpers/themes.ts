import { getLocalStorage } from './stored-canvas-size';

export const DEFAULT_THEME_ID = 'system';
const LEGACY_DEFAULT_THEME_ID = 'default';
export const THEMES_KEY = 'paint.themes';

export const THEME_ITEMS = [
  { property: '--canvas', label: 'Canvas Background', defaultColor: '#808080' },
  {
    property: '--button-face',
    label: 'App background',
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
  { property: '--scrollbar-face', label: 'Scroll bars', defaultColor: '#C0C0C0' },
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
  backgroundImage?: string;
}

export interface ThemeSettings {
  activeId: string;
  themes: Theme[];
}

const themeModules = import.meta.glob<unknown>('../themes/*.json', {
  eager: true,
  import: 'default',
});

const bundledThemes = Object.values(themeModules)
  .map(readTheme)
  .filter((theme): theme is Theme => !!theme);

export const SYSTEM_THEME_CONFIG = bundledThemes.find(
  (theme) => theme.id === DEFAULT_THEME_ID,
) ?? { id: DEFAULT_THEME_ID, name: 'Use system', colors: {} };
export const BUILTIN_THEMES = bundledThemes.filter(
  (theme) => theme.id !== DEFAULT_THEME_ID,
);
export const BUILTIN_THEME_IDS = new Set([
  DEFAULT_THEME_ID,
  ...BUILTIN_THEMES.map(({ id }) => id),
]);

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
      return { ...DEFAULT_SETTINGS, themes: BUILTIN_THEMES };
    }
    const record = stored as Record<string, unknown>;
    const storedThemes = Array.isArray(record.themes)
      ? record.themes.map(readTheme).filter((theme): theme is Theme => !!theme)
      : [];
    const themes = [
      ...BUILTIN_THEMES,
      ...storedThemes.filter(
        ({ id }) => !BUILTIN_THEMES.some((builtin) => builtin.id === id),
      ),
    ];
    // Older versions called the OS-following choice "default".
    if (record.activeId === LEGACY_DEFAULT_THEME_ID) record.activeId = DEFAULT_THEME_ID;
    const activeId =
      typeof record.activeId === 'string' &&
      (record.activeId === DEFAULT_THEME_ID ||
        themes.some(({ id }) => id === record.activeId))
        ? record.activeId
        : DEFAULT_THEME_ID;
    return { activeId, themes };
  } catch {
    return { ...DEFAULT_SETTINGS, themes: BUILTIN_THEMES };
  }
}

export function storeThemeSettings(
  settings: ThemeSettings,
  storage: Storage | null = getLocalStorage(),
): boolean {
  try {
    if (!storage) return false;
    const serialized = JSON.stringify(settings);
    storage.setItem(THEMES_KEY, serialized);
    return storage.getItem(THEMES_KEY) === serialized;
  } catch {
    return false;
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
    if (!theme.colors['--scrollbar-face']) {
      colors['--scrollbar-face'] = colors['--button-face'];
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
  host.style.setProperty('--app-background-image', theme?.backgroundImage
    ? `url("${theme.backgroundImage}")`
    : 'none');
  if (theme?.backgroundImage) {
    host.style.setProperty('--app-surface-color', 'transparent');
    host.style.setProperty('--app-workspace-color', 'transparent');
  } else {
    host.style.removeProperty('--app-surface-color');
    host.style.removeProperty('--app-workspace-color');
  }
  host.style.backgroundImage = 'var(--app-background-image)';
  host.style.backgroundSize = 'cover';
  host.style.backgroundPosition = 'center';
  host.style.backgroundRepeat = 'no-repeat';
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
  const backgroundImage =
    typeof record.backgroundImage === 'string' &&
    /^data:image\/(?:png|jpeg|gif|webp|avif);base64,/i.test(record.backgroundImage)
      ? record.backgroundImage
      : undefined;
  return {
    id: record.id,
    name: record.name.trim().slice(0, 40),
    colors,
    ...(backgroundImage ? { backgroundImage } : {}),
  };
}

export function parseThemeConfig(value: unknown): Theme | undefined {
  return readTheme(value);
}

function isColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
}
