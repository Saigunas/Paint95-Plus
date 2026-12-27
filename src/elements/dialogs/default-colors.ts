import { css, html, LitElement } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { DEFAULT_COLORS } from '../../data/colors';
import { DialogKeys } from '../../helpers/dialog-key-controller';
import { keepFocus } from '../../helpers/dialog-focus';
import { centreOnApp, placeWhenShown } from '../../helpers/dialog-place';
import { getDialogTitleMenu } from '../../helpers/open-title-menu';
import { getDefaultDrawingColors, storeDefaultDrawingColors } from '../../helpers/stored-colors';

@customElement('paint-dialog-default-colors')
export class DefaultColors extends LitElement {
  @state() private colors = getDefaultDrawingColors() ?? { ...DEFAULT_COLORS };
  @state() private message = '';

  protected readonly keys = new DialogKeys(this, {
    cancel: () => this.close(),
    titleMenu: getDialogTitleMenu(this),
  });

  static styles = css`
    paint-window { width: 280px; }
    .content { padding: 12px; }
    label { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    input[type='color'] { width: 42px; height: 24px; }
    .actions { display: flex; justify-content: flex-end; gap: 5px; margin-top: 10px; }
  `;

  protected firstUpdated(): void {
    placeWhenShown(this, (window) => centreOnApp(this, window));
  }

  render() {
    return html`
      <paint-window caption="Default colors" close @mousedown="${keepFocus}">
        <div class="content">
          <label>Canvas color <input type="color" .value="${this.colors.secondary}"
            @input="${(event: Event) => this.change('secondary', event)}" /></label>
          <label>Paintbrush color <input type="color" .value="${this.colors.primary}"
            @input="${(event: Event) => this.change('primary', event)}" /></label>
          <div role="status">${this.message}</div>
          <div class="actions">
            <paint-button @click="${() => { this.colors = { ...DEFAULT_COLORS }; this.message = 'Save to restore defaults.'; }}">Reset</paint-button>
            <paint-button @click="${() => this.save()}">Save</paint-button>
            <paint-button @click="${() => this.close()}">Close</paint-button>
          </div>
        </div>
      </paint-window>`;
  }

  private change(key: 'primary' | 'secondary', event: Event): void {
    this.colors = { ...this.colors, [key]: (event.currentTarget as HTMLInputElement).value };
    this.message = '';
  }

  private save(): void {
    this.message = storeDefaultDrawingColors(this.colors)
      ? 'Saved for new pictures.'
      : 'Could not save defaults.';
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent('close'));
  }
}
