import { css, html, LitElement } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { DialogKeys } from '../../helpers/dialog-key-controller';
import { keepFocus } from '../../helpers/dialog-focus';
import { centreOnApp, placeWhenShown } from '../../helpers/dialog-place';
import { getDialogTitleMenu } from '../../helpers/open-title-menu';

interface WindowSettings {
  width: number;
  height: number;
  rememberSize: boolean;
}

@customElement('paint-dialog-window-size')
export class WindowSizeDialog extends LitElement {
  @state() private settings: WindowSettings = { width: 1100, height: 780, rememberSize: true };
  @state() private available = false;
  @state() private message = 'Loading window settings…';

  protected readonly keys = new DialogKeys(this, {
    cancel: () => this.close(),
    titleMenu: getDialogTitleMenu(this),
  });

  static styles = css`
    paint-window { width: 300px; }
    .content { padding: 12px; }
    .row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    input[type='number'] { width: 80px; }
    .actions { display: flex; justify-content: flex-end; gap: 5px; margin-top: 10px; }
  `;

  protected firstUpdated(): void {
    placeWhenShown(this, (window) => centreOnApp(this, window));
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const response = await fetch('/__paint_window_settings');
      if (!response.ok) throw new Error();
      const settings = await response.json() as WindowSettings;
      if (!Number.isInteger(settings.width) || !Number.isInteger(settings.height) ||
          typeof settings.rememberSize !== 'boolean') throw new Error();
      this.settings = settings;
      this.available = true;
      this.message = 'Applies when the app is opened again.';
    } catch {
      this.message = 'Window settings are available in the EXE and Dev app.';
    }
  }

  private async save(): Promise<void> {
    const { width, height } = this.settings;
    if (!Number.isInteger(width) || !Number.isInteger(height) ||
        width < 320 || width > 7680 || height < 240 || height > 4320) {
      this.message = 'Enter a width of 320–7680 and height of 240–4320.';
      return;
    }
    try {
      const response = await fetch('/__paint_window_settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.settings),
      });
      if (!response.ok) throw new Error();
      this.message = 'Saved for the next launch.';
    } catch { this.message = 'Could not save window settings.'; }
  }

  render() {
    return html`
      <paint-window caption="Window Size" close @mousedown="${keepFocus}">
        <div class="content">
          <label class="row">Default width (px)
            <input type="number" min="320" max="7680" .value="${String(this.settings.width)}"
              @input="${(event: Event) => this.settings = { ...this.settings, width: (event.target as HTMLInputElement).valueAsNumber }}" />
          </label>
          <label class="row">Default height (px)
            <input type="number" min="240" max="4320" .value="${String(this.settings.height)}"
              @input="${(event: Event) => this.settings = { ...this.settings, height: (event.target as HTMLInputElement).valueAsNumber }}" />
          </label>
          <label><input type="checkbox" .checked="${this.settings.rememberSize}"
            @change="${(event: Event) => this.settings = { ...this.settings, rememberSize: (event.target as HTMLInputElement).checked }}" /> Remember resized window</label>
          <p role="status">${this.message}</p>
          <div class="actions">
            <paint-button ?disabled="${!this.available}" @click="${() => this.save()}">Save</paint-button>
            <paint-button @click="${() => this.dispatchEvent(new CustomEvent('close'))}">Close</paint-button>
          </div>
        </div>
      </paint-window>`;
  }

  private close(): void { this.dispatchEvent(new CustomEvent('close')); }
}
