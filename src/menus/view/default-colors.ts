import { showDialog } from '../../helpers/dialog';
import type { DrawingContext } from '../../models/drawing-context';
import type { MenuAction } from '../../models/menu-action';

export class DefaultColorsAction implements MenuAction {
  async execute(drawingContext: DrawingContext): Promise<void> {
    await showDialog(drawingContext.element, 'paint-dialog-default-colors');
  }
}
