import { storeToolView } from '../../helpers/stored-tool-view';
import { updateContext } from '../../helpers/update-context';
import type { DrawingContext } from '../../models/drawing-context';
import type { MenuAction } from '../../models/menu-action';

export class ToolRowsAction implements MenuAction {
  constructor(private readonly rows: 1 | 2) {}

  isChecked({ view }: DrawingContext): boolean {
    return view.toolRows === this.rows;
  }

  execute(drawingContext: DrawingContext): void {
    drawingContext.view.toolRows = this.rows;
    storeToolView(drawingContext.view);
    updateContext(drawingContext.element);
  }
}

export class ToolOptionsAction implements MenuAction {
  constructor(private readonly mode: 'popup' | 'persistent') {}

  isChecked({ view }: DrawingContext): boolean {
    return view.toolOptions === this.mode;
  }

  execute(drawingContext: DrawingContext): void {
    drawingContext.view.toolOptions = this.mode;
    storeToolView(drawingContext.view);
    updateContext(drawingContext.element);
  }
}

export class ToolOrderAction implements MenuAction {
  constructor(private readonly order: 'classic' | 'sequential') {}

  isChecked({ view }: DrawingContext): boolean {
    return view.toolOrder === this.order;
  }

  execute(drawingContext: DrawingContext): void {
    drawingContext.view.toolOrder = this.order;
    storeToolView(drawingContext.view);
    updateContext(drawingContext.element);
  }
}

export class ToolFrameAction implements MenuAction {
  isChecked({ view }: DrawingContext): boolean {
    return view.toolFrame;
  }

  execute(drawingContext: DrawingContext): void {
    drawingContext.view.toolFrame = !drawingContext.view.toolFrame;
    storeToolView(drawingContext.view);
    updateContext(drawingContext.element);
  }
}
