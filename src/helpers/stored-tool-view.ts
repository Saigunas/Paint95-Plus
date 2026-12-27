import type { DrawingContext } from '../models/drawing-context';
import { getLocalStorage } from './stored-canvas-size';

export const TOOL_VIEW_KEY = 'paint.toolView';
export type StoredToolView = Pick<
  DrawingContext['view'],
  'toolRows' | 'toolOptions' | 'toolOrder' | 'toolFrame' | 'toolLayout'
>;

const DEFAULT_TOOL_VIEW: StoredToolView = {
  toolRows: 2,
  toolOptions: 'popup',
  toolOrder: 'classic',
  toolFrame: true,
  toolLayout: 'sidebar',
};

export function getStoredToolView(
  storage: Storage | null = getLocalStorage(),
): StoredToolView {
  try {
    const stored: unknown = JSON.parse(storage?.getItem(TOOL_VIEW_KEY) ?? '');
    if (typeof stored === 'object' && stored !== null) {
      const { toolRows, toolOptions, toolOrder, toolFrame, toolLayout } =
        stored as Record<string, unknown>;
      return {
        toolRows:
          toolRows === 1 ? 1 : toolRows === 2 ? 2 : DEFAULT_TOOL_VIEW.toolRows,
        toolOptions:
          toolOptions === 'persistent' || toolOptions === 'popup'
            ? toolOptions
            : DEFAULT_TOOL_VIEW.toolOptions,
        toolOrder:
          toolOrder === 'sequential' || toolOrder === 'classic'
            ? toolOrder
            : DEFAULT_TOOL_VIEW.toolOrder,
        toolFrame:
          typeof toolFrame === 'boolean'
            ? toolFrame
            : DEFAULT_TOOL_VIEW.toolFrame,
        toolLayout:
          toolLayout === 'vertical' || toolLayout === 'sidebar'
            ? toolLayout
            : DEFAULT_TOOL_VIEW.toolLayout,
      };
    }
  } catch {
    // The storage is unavailable or does not contain valid JSON.
  }
  return { ...DEFAULT_TOOL_VIEW };
}

export function storeToolView(
  { toolRows, toolOptions, toolOrder, toolFrame, toolLayout }: StoredToolView,
  storage: Storage | null = getLocalStorage(),
): void {
  try {
    storage?.setItem(
      TOOL_VIEW_KEY,
      JSON.stringify({
        toolRows,
        toolOptions,
        toolOrder,
        toolFrame,
        toolLayout,
      }),
    );
  } catch {
    // The storage is full or not allowed: the settings are not remembered.
  }
}
