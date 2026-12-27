import { getLocalStorage } from './stored-canvas-size';

export interface StoredColors {
  primary: string;
  secondary: string;
}

/** The key under which the selected drawing and background colors are kept. */
export const COLORS_KEY = 'paint.colors';
export const DEFAULT_DRAWING_COLORS_KEY = 'paint.defaultDrawingColors';

/** Returns explicitly configured defaults for new pictures, when available. */
export function getDefaultDrawingColors(
  storage: Storage | null = getLocalStorage(),
): StoredColors | undefined {
  try {
    const value = JSON.parse(storage?.getItem(DEFAULT_DRAWING_COLORS_KEY) ?? 'null');
    if (value && isColor(value.primary) && isColor(value.secondary)) {
      return { primary: value.primary, secondary: value.secondary };
    }
  } catch {
    // Use the existing defaults when storage is unavailable or invalid.
  }
  return undefined;
}

export function storeDefaultDrawingColors(
  colors: StoredColors,
  storage: Storage | null = getLocalStorage(),
): boolean {
  try {
    if (!storage || !isColor(colors.primary) || !isColor(colors.secondary)) return false;
    storage.setItem(DEFAULT_DRAWING_COLORS_KEY, JSON.stringify(colors));
    return true;
  } catch {
    return false;
  }
}

/** Returns the last selected colors, using the given defaults when absent. */
export function getStoredColors(
  fallback: StoredColors,
  storage: Storage | null = getLocalStorage(),
): StoredColors {
  try {
    const value: unknown = JSON.parse(storage?.getItem(COLORS_KEY) ?? '');
    if (typeof value === 'object' && value !== null) {
      const { primary, secondary } = value as Record<string, unknown>;
      return {
        primary: isColor(primary) ? primary : fallback.primary,
        secondary: isColor(secondary) ? secondary : fallback.secondary,
      };
    }
  } catch {
    // The storage is not available, or it holds something else.
  }
  return { ...fallback };
}

/** Remembers the selected colors for the next fresh canvas. */
export function storeColors(
  colors: StoredColors,
  storage: Storage | null = getLocalStorage(),
): void {
  try {
    storage?.setItem(
      COLORS_KEY,
      JSON.stringify({ primary: colors.primary, secondary: colors.secondary }),
    );
  } catch {
    // The storage is full or not allowed: the colors are not remembered.
  }
}

function isColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
}
