import { showDialog } from '../../helpers/dialog';
import { getOwnApp } from '../../helpers/own-app';
import type { DrawingContext } from '../../models/drawing-context';
import type { MenuAction } from '../../models/menu-action';

export class ThemesAction implements MenuAction {
  async execute(drawingContext: DrawingContext): Promise<void> {
    await showDialog(drawingContext.element, 'paint-dialog-themes', {
      appElement: getOwnApp(drawingContext.element) ?? undefined,
    });
  }
}
