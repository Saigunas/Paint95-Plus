import { CustomAction } from './custom';
import { DefaultColorsAction } from './default-colors';
import { WindowSizeAction } from './window-size';
import { LargeSizeAction } from './large-size';
import { NormalSizeAction } from './normal-size';
import { TextToolbarAction } from './text-toolbar';
import { ViewBitmapAction } from './view-bitmap';
import { StatusBarAction } from './status-bar';
import { ToolBoxAction } from './tool-box';
import { ColorBoxAction } from './color-box';
import { ShowGridAction } from './show-grid';
import { ShowThumbnailAction } from './show-thumbnail';
import {
  ToolFrameAction,
  ToolLayoutAction,
  ToolOptionsAction,
  ToolOrderAction,
  ToolRowsAction,
} from './tool-view';
import type { MenuEntry } from '../../models/menu';

// The menu of a box for a text shows this entry as well.
export const textToolbarEntry: MenuEntry = {
  caption: 'Text Toolbar',
  mnemonic: 'e',
  helpText: 'Shows or hides the text toolbar.',
  instance: new TextToolbarAction(),
};

export const viewMenu: MenuEntry = {
  caption: 'View',
  mnemonic: 'V',
  helpText: '',
  entries: [
    {
      caption: 'Tool Box',
      shortcut: 'Ctrl+T',
      mnemonic: 'T',
      helpText: 'Shows or hides the tool box.',
      instance: new ToolBoxAction(),
    },
    {
      caption: 'Layout',
      mnemonic: 'L',
      helpText: 'Places the tool box at the side or above the canvas.',
      entries: [
        {
          caption: 'Classic',
          mnemonic: 'C',
          helpText: 'Shows the classic tool box at the left of the canvas.',
          instance: new ToolLayoutAction('sidebar'),
        },
        {
          caption: 'Vertical',
          mnemonic: 'V',
          helpText: 'Shows the tool box above the canvas.',
          instance: new ToolLayoutAction('vertical'),
        },
      ],
    },
    {
      caption: 'Color Box',
      shortcut: 'Ctrl+A',
      mnemonic: 'C',
      helpText: 'Shows or hides the color box.',
      instance: new ColorBoxAction(),
    },
    {
      caption: 'Default Colors...',
      helpText: 'Sets the canvas and paintbrush colors for new pictures.',
      instance: new DefaultColorsAction(),
    },
    {
      caption: 'Window Size...',
      helpText: 'Sets the default window size and resize remembering.',
      instance: new WindowSizeAction(),
    },
    {
      caption: 'Status Bar',
      mnemonic: 'S',
      helpText: 'Shows or hides the status bar.',
      instance: new StatusBarAction(),
    },
    {
      caption: 'Tool Rows',
      mnemonic: 'R',
      helpText: 'Shows the tools in one or two rows.',
      entries: [
        {
          caption: 'One Row',
          mnemonic: 'O',
          helpText: 'Shows the tools in one row.',
          instance: new ToolRowsAction(1),
        },
        {
          caption: 'Two Rows',
          mnemonic: 'T',
          helpText: 'Shows the tools in two rows.',
          instance: new ToolRowsAction(2),
        },
      ],
    },
    {
      caption: 'Tool Options',
      mnemonic: 'p',
      helpText: 'Chooses how tool options are shown.',
      entries: [
        {
          caption: 'Dropdown',
          mnemonic: 'D',
          helpText: 'Opens tool options beside the tool.',
          instance: new ToolOptionsAction('popup'),
        },
        {
          caption: 'Persistent',
          mnemonic: 'e',
          helpText: 'Keeps the tool options box visible.',
          instance: new ToolOptionsAction('persistent'),
        },
      ],
    },
    {
      caption: 'Tool Order',
      mnemonic: 'd',
      helpText: 'Chooses how tools are ordered in two rows.',
      entries: [
        {
          caption: 'Classic Paint',
          mnemonic: 'C',
          helpText: 'Places related tools above and below each other.',
          instance: new ToolOrderAction('classic'),
        },
        {
          caption: 'Sequential',
          mnemonic: 'S',
          helpText: 'Places tools from left to right, then top to bottom.',
          instance: new ToolOrderAction('sequential'),
        },
      ],
    },
    {
      caption: 'Tool Frame',
      mnemonic: 'F',
      helpText: 'Shows or hides the recessed frame around the tools.',
      instance: new ToolFrameAction(),
    },
    {
      separator: true,
    },
    {
      caption: 'Zoom',
      mnemonic: 'Z',
      helpText: '',
      entries: [
        {
          caption: 'Normal Size',
          mnemonic: 'N',
          shortcut: 'Ctrl+PgUp',
          helpText: 'Zooms the picture to 100%.',
          instance: new NormalSizeAction(),
        },
        {
          caption: 'Large Size',
          mnemonic: 'L',
          shortcut: 'Ctrl+PgDn',
          helpText: 'Zooms the picture to 400%.',
          instance: new LargeSizeAction(),
        },
        {
          caption: 'Custom...',
          mnemonic: 'u',
          helpText: 'Zooms the picture.',
          instance: new CustomAction(),
        },
        {
          separator: true,
        },
        {
          caption: 'Show Grid',
          mnemonic: 'G',
          shortcut: 'Ctrl+G',
          helpText: 'Shows or hides the grid.',
          instance: new ShowGridAction(),
        },
        {
          caption: 'Show Thumbnail',
          mnemonic: 'h',
          helpText: 'Shows or hides the thumbnail view of the picture.',
          instance: new ShowThumbnailAction(),
        },
      ],
    },
    {
      caption: 'View Bitmap',
      mnemonic: 'V',
      shortcut: 'Ctrl+F',
      helpText: 'Displays the entire picture.',
      instance: new ViewBitmapAction(),
    },
    textToolbarEntry,
  ],
};
