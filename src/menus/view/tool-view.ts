import { storeToolView } from '../../helpers/stored-tool-view';
import { storeBars } from '../../helpers/stored-bars';
import { updateContext } from '../../helpers/update-context';
import type { DrawingContext } from '../../models/drawing-context';
import type { MenuAction } from '../../models/menu-action';

const verticalOnly = ({ view }: DrawingContext): boolean =>
  view.toolLayout === 'vertical';

export class ToolRowsAction implements MenuAction {
  constructor(private readonly rows: 1 | 2) {}
  canExecute = verticalOnly;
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
  canExecute = verticalOnly;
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
  canExecute = verticalOnly;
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
  canExecute = verticalOnly;
  isChecked({ view }: DrawingContext): boolean {
    return view.toolFrame;
  }
  execute(drawingContext: DrawingContext): void {
    drawingContext.view.toolFrame = !drawingContext.view.toolFrame;
    storeToolView(drawingContext.view);
    updateContext(drawingContext.element);
  }
}

export class ToolLayoutAction implements MenuAction {
  constructor(private readonly layout: 'sidebar' | 'vertical') {}
  isChecked({ view }: DrawingContext): boolean {
    return view.toolLayout === this.layout;
  }
  execute(drawingContext: DrawingContext): void {
    drawingContext.view.toolLayout = this.layout;
    if (this.layout === 'sidebar') {
      drawingContext.view.toolBoxPlace = { docked: true, side: 'left', offset: 0 };
      storeBars(drawingContext.view);
    }
    if (this.layout === 'vertical') {
      drawingContext.view.toolRows = 2;
      drawingContext.view.toolOptions = 'persistent';
      drawingContext.view.toolOrder = 'classic';
      drawingContext.view.toolFrame = true;
    }
    storeToolView(drawingContext.view);
    updateContext(drawingContext.element);
  }
}
