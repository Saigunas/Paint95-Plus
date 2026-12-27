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
  applyStoredTheme,
  BUILTIN_THEME_IDS,
  BUILTIN_THEMES,
  DEFAULT_THEME_ID,
  defaultThemeColors,
  getTheme,
  getThemeColors,
  getThemeSettings,
  parseThemeConfig,
  SYSTEM_THEME_CONFIG,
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
  @state() private draftName = 'Use system';
  @state() private draftColors: Record<ThemeProperty, string> =
    defaultThemeColors();
  @state() private draftBackgroundImage = '';
  @state() private draftImageName = '';
  @state() private editingNewTheme = false;
  @state() private message = '';
  private previewingImage = false;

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
        min-width: 0;
        margin: 0;
        padding: 7px 8px;
      }

      .color-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 5px;
        margin-bottom: 3px;
      }

      .color-row > label {
        min-height: 23px;
        display: flex;
        align-items: center;
      }

      input[type='color'] {
        box-sizing: border-box;
        justify-self: end;
        width: 42px;
        height: 24px;
        padding: 1px;
      }

      .app-background-controls {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 5px;
      }

      .app-background-controls input[type='color'] {
        box-sizing: border-box;
        flex: 0 0 42px;
      }

      .upload-image {
        position: relative;
        display: inline-flex;
        align-items: center;
        min-height: 23px;
        padding: 1px 5px;
        border: 1px solid var(--button-dark);
        background: var(--button-face);
        box-shadow: inset 1px 1px var(--button-light), inset -1px -1px var(--button-darker);
        white-space: nowrap;
      }

      .upload-image input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        opacity: 0;
        cursor: pointer;
      }

      .upload-image.disabled {
        opacity: 0.55;
      }

      .image-name {
        max-width: 90px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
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

      .share-actions {
        display: flex;
        gap: 5px;
        margin-top: 8px;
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
              <option value="${DEFAULT_THEME_ID}">Use system</option>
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
              ?disabled="${this.isPresetSelected}"
              @input="${(event: Event) =>
                (this.draftName = (
                  event.currentTarget as HTMLInputElement
                ).value)}"
            />
          </div>
          <fieldset class="colors">
            <legend>App colors</legend>
            ${THEME_ITEMS.map(({ property, label }) => html`
              <div class="color-row">
              <label for="${this.inputId(property)}">${label}</label>
              ${property === '--button-face'
                ? html`<div class="app-background-controls">
                    <label class="upload-image ${this.isPresetSelected ? 'disabled' : ''}">Upload image<input type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" ?disabled="${this.isPresetSelected}" @change="${(event: Event) => this.uploadBackground(event)}" /></label>
                    ${this.draftImageName && !this.isPresetSelected
                      ? html`<span class="image-name" title="${this.draftImageName}">${this.draftImageName}</span>
                          <paint-button @click="${() => this.clearBackgroundImage()}">Clear</paint-button>`
                      : ''}
                    <input
                      id="${this.inputId(property)}"
                      type="color"
                      .value="${this.draftColors[property]}"
                      ?disabled="${this.isPresetSelected}"
                      @input="${(event: Event) => this.changeColor(property, (event.currentTarget as HTMLInputElement).value)}"
                    />
                  </div>`
                : html`<input
                    id="${this.inputId(property)}"
                    type="color"
                    .value="${this.draftColors[property]}"
                    ?disabled="${this.isPresetSelected}"
                    @input="${(event: Event) => this.changeColor(property, (event.currentTarget as HTMLInputElement).value)}"
                  />`}
              </div>
            `)}
          </fieldset>
          <div class="message" role="status">${this.message}</div>
          <div class="theme-actions">
            <paint-button @click="${() => this.newTheme()}"
              >New Theme</paint-button
            >
            <paint-button
              @click="${() => this.deleteTheme()}"
              ?disabled="${
                this.isPresetSelected || this.editingNewTheme
              }"
              >Delete</paint-button
            >
          </div>
          <div class="share-actions">
            <paint-button @click="${() => this.chooseThemeFile()}">Import theme</paint-button>
            <paint-button @click="${() => this.exportTheme()}">Export theme</paint-button>
            <input id="theme-file-import" type="file" accept=".json,application/json" hidden @change="${(event: Event) => this.importTheme(event)}" />
          </div>
          <div class="buttons">
            <paint-button @click="${() => this.loadTheme()}"
              >Load Theme</paint-button
            >
            <paint-button @click="${() => this.saveTheme()}"
              ?disabled="${this.isPresetSelected}"
              >Save Theme</paint-button
            >
            <paint-button @click="${() => this.close()}">Close</paint-button>
          </div>
        </div>
      </paint-window>
    `;
  }

  private get isPresetSelected(): boolean {
    return BUILTIN_THEME_IDS.has(this.selectedId);
  }

  private selectTheme(id: string): void {
    this.restoreImagePreview();
    this.selectedId = id;
    this.editingNewTheme = id.startsWith('draft-');
    const theme = getTheme(
      { activeId: DEFAULT_THEME_ID, themes: this.themes },
      id,
    );
    this.draftName = theme?.name ?? 'Use system';
    this.draftColors = getThemeColors(theme);
    this.draftBackgroundImage = theme?.backgroundImage ?? '';
    this.draftImageName = theme?.backgroundImage ? 'Image selected' : '';
    this.message = '';
  }

  private newTheme(): void {
    this.restoreImagePreview();
    const sourceId = this.selectedId;
    this.selectedId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.editingNewTheme = true;
    this.draftName = 'New Theme';
    const settings = getThemeSettings();
    const source =
      getTheme(settings, sourceId) ?? getTheme(settings, settings.activeId);
    this.draftColors = getThemeColors(source);
    this.draftBackgroundImage = source?.backgroundImage ?? '';
    this.draftImageName = source?.backgroundImage ? 'Image selected' : '';
    this.message = 'Choose a name and colors, then save the theme.';
  }

  private changeColor(property: ThemeProperty, color: string): void {
    this.draftColors = { ...this.draftColors, [property]: color };
    this.message = 'Save the theme to keep these colors.';
  }

  private uploadBackground(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif'].includes(file.type)) {
      this.message = 'Choose a PNG, JPEG, GIF, WebP, or AVIF image.';
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result !== 'string') {
        this.message = 'The image could not be read.';
        return;
      }
      this.draftBackgroundImage = reader.result;
      this.draftImageName = file.name;
      this.previewImage();
      this.message = 'Image previewed. Save the theme to keep it.';
    });
    reader.addEventListener('error', () => {
      this.message = 'The image could not be read.';
    });
    reader.readAsDataURL(file);
  }

  private clearBackgroundImage(): void {
    this.draftBackgroundImage = '';
    this.draftImageName = '';
    this.previewImage();
    this.message = 'Save the theme to remove its background image.';
  }

  private previewImage(): void {
    if (!this.appElement) return;
    this.previewingImage = true;
    applyTheme(this.appElement, {
      id: this.selectedId,
      name: this.draftName,
      colors: this.draftColors,
      backgroundImage: this.draftBackgroundImage,
    });
  }

  private restoreImagePreview(): void {
    if (!this.previewingImage) return;
    this.previewingImage = false;
    if (this.appElement) applyStoredTheme(this.appElement);
  }

  private chooseThemeFile(): void {
    this.renderRoot
      .querySelector<HTMLInputElement>('#theme-file-import')
      ?.click();
  }

  private async importTheme(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    try {
      const imported = parseThemeConfig(JSON.parse(await file.text()));
      if (!imported) {
        this.message = 'This file is not a valid Paint95+ theme.';
        return;
      }
      if (BUILTIN_THEME_IDS.has(imported.id)) {
        this.message = 'That ID belongs to a built-in theme. Rename its ID in the JSON file.';
        return;
      }
      const updatedThemes = [
        ...this.themes.filter((theme) => theme.id !== imported.id),
        imported,
      ];
      if (!storeThemeSettings({ activeId: imported.id, themes: updatedThemes })) {
        this.message = 'Could not import. Browser storage may be full; try a smaller image.';
        return;
      }
      this.themes = updatedThemes;
      this.selectTheme(imported.id);
      if (this.appElement) applyTheme(this.appElement, imported);
      this.message = `${imported.name} imported and active.`;
    } catch {
      this.message = 'Could not read that theme file.';
    }
  }

  private exportTheme(): void {
    const selected = this.editingNewTheme
      ? {
          id: `theme-${this.draftName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: this.draftName.trim() || 'New Theme',
          colors: { ...this.draftColors },
          ...(this.draftBackgroundImage
            ? { backgroundImage: this.draftBackgroundImage }
            : {}),
        }
      : this.selectedId === DEFAULT_THEME_ID
        ? SYSTEM_THEME_CONFIG
        : getTheme({ activeId: DEFAULT_THEME_ID, themes: this.themes }, this.selectedId);
    if (!selected) {
      this.message = 'Select or save a theme before exporting it.';
      return;
    }
    const blob = new Blob([`${JSON.stringify(selected, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selected.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    link.click();
    URL.revokeObjectURL(url);
    this.message = `${selected.name} exported as a theme JSON file.`;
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
    this.message = storeThemeSettings({
      activeId: this.selectedId,
      themes: this.themes,
    })
      ? `${this.draftName} is active.`
      : `${this.draftName} is active until the app closes; storage is unavailable.`;
  }

  private saveTheme(): void {
    const name = this.draftName.trim();
    if (!name) {
      this.message = 'Enter a theme name first.';
      return;
    }
    const isBuiltIn = this.selectedId === DEFAULT_THEME_ID ||
      BUILTIN_THEMES.some((theme) => theme.id === this.selectedId);
    const isNew = this.editingNewTheme || isBuiltIn;
    const id = isNew
      ? `theme-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      : this.selectedId;
    const theme: Theme = {
      id,
      name: name.slice(0, 40),
      colors: { ...this.draftColors },
      ...(this.draftBackgroundImage
        ? { backgroundImage: this.draftBackgroundImage }
        : {}),
    };
    const updatedThemes = isNew
      ? [...this.themes.filter((saved) => saved.id !== id), theme]
      : this.themes.map((saved) => (saved.id === id ? theme : saved));
    if (!storeThemeSettings({ activeId: id, themes: updatedThemes })) {
      this.message = 'Could not save. Storage may be full; try a smaller image.';
      return;
    }
    this.themes = [...updatedThemes];
    this.selectedId = id;
    this.editingNewTheme = false;
    this.draftImageName = this.draftBackgroundImage ? 'Image selected' : '';
    if (this.appElement) applyTheme(this.appElement, theme);
    this.message = `${theme.name} saved and active.`;
  }

  private deleteTheme(): void {
    if (
      this.selectedId === DEFAULT_THEME_ID ||
      BUILTIN_THEMES.some((theme) => theme.id === this.selectedId) ||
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
      ? 'Theme deleted. Use system is active.'
      : 'Theme deleted.';
  }

  private inputId(property: ThemeProperty): string {
    return `theme-${property.slice(2)}`;
  }

  private close(): void {
    this.restoreImagePreview();
    this.dispatchEvent(new CustomEvent('close'));
  }
}
