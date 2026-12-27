import {
  css,
  CSSResultGroup,
  html,
  LitElement,
  PropertyValues,
  TemplateResult,
} from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { centreOnApp, placeWhenShown } from '../../helpers/dialog-place';
import { DialogKeys } from '../../helpers/dialog-key-controller';
import { getDialogTitleMenu } from '../../helpers/open-title-menu';
import {
  applyTheme,
  BUILTIN_DARK_THEME,
  DEFAULT_THEME_ID,
  defaultThemeColors,
  getTheme,
  getThemeColors,
  getThemeSettings,
  storeThemeSettings,
  THEME_ITEMS,
  type Theme,
  type ThemeProperty,
} from '../../helpers/themes';
import { keepFocus } from '../../helpers/dialog-focus';

@customElement('paint-dialog-themes')
export class Themes extends LitElement {
  @property({ attribute: false }) appElement?: HTMLElement;
  @state() private themes: Theme[] = [];
  @state() private selectedId = DEFAULT_THEME_ID;
  @state() private draftName = 'Default';
  @state() private draftColors: Record<ThemeProperty, string> =
    defaultThemeColors();
  @state() private editingNewTheme = false;
  @state() private message = '';

  protected readonly keys = new DialogKeys(this, {
    cancel: () => this.close(),
    titleMenu: getDialogTitleMenu(this),
  });

  static get styles(): CSSResultGroup {
    return css`
      :host {
        position: absolute;
        inset: 0;
        z-index: var(--z-index-dialog);
      }

      paint-window {
        width: 430px;
      }

      .content {
        padding: 10px 12px 12px;
      }

      .theme-row,
      .theme-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 8px;
      }

      select,
      input[type='text'] {
        box-sizing: border-box;
        min-width: 0;
        font: inherit;
      }

      select {
        flex: 1;
      }

      input[type='text'] {
        width: 170px;
        padding: 2px 3px;
      }

      .colors {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 46px;
        align-items: center;
        row-gap: 3px;
        margin: 0;
        padding: 7px 8px;
      }

      .colors label {
        min-height: 23px;
        display: flex;
        align-items: center;
      }

      input[type='color'] {
        width: 42px;
        height: 24px;
        padding: 1px;
      }

      .message {
        min-height: 16px;
        margin: 7px 0 2px;
      }

      .buttons {
        display: flex;
        justify-content: flex-end;
        gap: 5px;
        margin-top: 9px;
      }

      .buttons paint-button {
        min-width: 72px;
      }
    `;
  }

  protected firstUpdated(_changedProperties: PropertyValues): void {
    super.firstUpdated(_changedProperties);
    const settings = getThemeSettings();
    this.themes = settings.themes;
    this.selectTheme(settings.activeId);
    placeWhenShown(this, (window) => centreOnApp(this, window));
    this.renderRoot.querySelector('select')?.focus();
  }

  render(): TemplateResult {
    return html`
      <paint-window caption="Themes" help close @mousedown="${keepFocus}">
        <div class="content">
          <div class="theme-row">
            <label for="theme-list">Theme:</label>
            <select
              id="theme-list"
              .value="${this.selectedId}"
              @change="${(event: Event) =>
                this.selectTheme(
                  (event.currentTarget as HTMLSelectElement).value,
                )}"
            >
              <option value="default">Default</option>
              ${this.themes.map(
                (theme) =>
                  html`<option value="${theme.id}">${theme.name}</option>`,
              )}
              ${
                this.editingNewTheme
                  ? html`<option value="${this.selectedId}">
                      Unsaved theme
                    </option>`
                  : ''
              }
            </select>
          </div>
          <div class="theme-row">
            <label for="theme-name">Name:</label>
            <input
              id="theme-name"
              type="text"
              maxlength="40"
              .value="${this.draftName}"
              @input="${(event: Event) =>
                (this.draftName = (
                  event.currentTarget as HTMLInputElement
                ).value)}"
            />
          </div>
          <fieldset class="colors">
            <legend>App colors</legend>
            ${THEME_ITEMS.map(
              ({ property, label }) => html`
                <label for="${this.inputId(property)}">${label}</label>
                <input
                  id="${this.inputId(property)}"
                  type="color"
                  .value="${this.draftColors[property]}"
                  @input="${(event: Event) =>
                    this.changeColor(
                      property,
                      (event.currentTarget as HTMLInputElement).value,
                    )}"
                />
              `,
            )}
          </fieldset>
          <div class="message" role="status">${this.message}</div>
          <div class="theme-actions">
            <paint-button @click="${() => this.newTheme()}"
              >New Theme</paint-button
            >
            <paint-button
              @click="${() => this.deleteTheme()}"
              ?disabled="${
                this.selectedId === DEFAULT_THEME_ID ||
                this.selectedId === BUILTIN_DARK_THEME.id ||
                this.editingNewTheme
              }"
              >Delete</paint-button
            >
          </div>
          <div class="buttons">
            <paint-button @click="${() => this.loadTheme()}"
              >Load Theme</paint-button
            >
            <paint-button @click="${() => this.saveTheme()}"
              >Save Theme</paint-button
            >
            <paint-button @click="${() => this.close()}">Close</paint-button>
          </div>
        </div>
      </paint-window>
    `;
  }

  private selectTheme(id: string): void {
    this.selectedId = id;
    this.editingNewTheme = id.startsWith('draft-');
    const theme = getTheme(
      { activeId: DEFAULT_THEME_ID, themes: this.themes },
      id,
    );
    this.draftName = theme?.name ?? 'Default';
    this.draftColors = getThemeColors(theme);
    this.message = '';
  }

  private newTheme(): void {
    const sourceId = this.selectedId;
    this.selectedId = `draft-${Date.now()}`;
    this.editingNewTheme = true;
    this.draftName = 'New Theme';
    const settings = getThemeSettings();
    const source =
      getTheme(settings, sourceId) ?? getTheme(settings, settings.activeId);
    this.draftColors = getThemeColors(source);
    this.message = 'Choose a name and colors, then save the theme.';
  }

  private changeColor(property: ThemeProperty, color: string): void {
    this.draftColors = { ...this.draftColors, [property]: color };
    this.message = 'Save the theme to keep these colors.';
  }

  private loadTheme(): void {
    if (this.editingNewTheme) {
      this.message = 'Save the new theme before loading it.';
      return;
    }
    const theme = getTheme(
      { activeId: DEFAULT_THEME_ID, themes: this.themes },
      this.selectedId,
    );
    if (this.appElement) applyTheme(this.appElement, theme);
    storeThemeSettings({ activeId: this.selectedId, themes: this.themes });
    this.message = `${this.draftName} is active.`;
  }

  private saveTheme(): void {
    const name = this.draftName.trim();
    if (!name) {
      this.message = 'Enter a theme name first.';
      return;
    }
    const isNew = this.editingNewTheme || this.selectedId === DEFAULT_THEME_ID;
    const id = isNew
      ? `theme-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      : this.selectedId;
    const theme: Theme = {
      id,
      name: name.slice(0, 40),
      colors: { ...this.draftColors },
    };
    this.themes = isNew
      ? [...this.themes, theme]
      : this.themes.map((saved) => (saved.id === id ? theme : saved));
    this.selectedId = id;
    this.editingNewTheme = false;
    if (this.appElement) applyTheme(this.appElement, theme);
    storeThemeSettings({ activeId: id, themes: this.themes });
    this.message = `${theme.name} saved and active.`;
  }

  private deleteTheme(): void {
    if (
      this.selectedId === DEFAULT_THEME_ID ||
      this.selectedId === BUILTIN_DARK_THEME.id ||
      this.editingNewTheme
    ) {
      return;
    }
    const settings = getThemeSettings();
    const deletingActive = settings.activeId === this.selectedId;
    this.themes = this.themes.filter((theme) => theme.id !== this.selectedId);
    const activeId = deletingActive ? DEFAULT_THEME_ID : settings.activeId;
    const active = getTheme({ activeId, themes: this.themes }, activeId);
    if (this.appElement) applyTheme(this.appElement, active);
    storeThemeSettings({ activeId, themes: this.themes });
    this.selectTheme(DEFAULT_THEME_ID);
    this.message = deletingActive
      ? 'Theme deleted. Default is active.'
      : 'Theme deleted.';
  }

  private inputId(property: ThemeProperty): string {
    return `theme-${property.slice(2)}`;
  }

  private close(): void {
    this.dispatchEvent(new CustomEvent('close'));
  }
}
