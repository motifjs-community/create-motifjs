import { Component } from '@motifx/core';
import { NotesService } from '../services/notes';
import { DENSITIES, SettingsService, THEMES, type Density, type Theme } from '../services/settings';

const label = (value: string) => value[0].toUpperCase() + value.slice(1);

/**
 * Appearance and housekeeping. Loaded on demand (its route uses
 * `() => import(...)`), so it lives in its own chunk.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class SettingsPage extends Component {
  notes = this.getService(NotesService)!;
  settings = this.getService(SettingsService)!;

  override view() {
    return (
      <main class="detail">
        <div class="toolbar">
          <span class="toolbar__spacer"></span>
        </div>
        <section class="page">
          <h1>Settings</h1>
          <p class="lead">
            Kept in <code>SettingsService</code> and written to <code>localStorage</code>; the design system reads them as
            attributes on <code>&lt;html&gt;</code>.
          </p>

          <section class="section">
            <h2>Appearance</h2>
            <div class="setting">
              <div class="setting__text">
                <span>Theme</span>
                <small>System follows your operating system.</small>
              </div>
              <div class="seg" role="group" aria-label="Theme">
                {THEMES.map((theme: Theme) => (
                  <button
                    key={theme}
                    type="button"
                    aria-pressed={() => this.settings.state.theme === theme}
                    onclick={() => this.settings.setTheme(theme)}
                  >
                    {label(theme)}
                  </button>
                ))}
              </div>
            </div>
            <div class="setting">
              <div class="setting__text">
                <span>Density</span>
                <small>Compact shrinks every control, bar and row.</small>
              </div>
              <div class="seg" role="group" aria-label="Density">
                {DENSITIES.map((density: Density) => (
                  <button
                    key={density}
                    type="button"
                    aria-pressed={() => this.settings.state.density === density}
                    onclick={() => this.settings.setDensity(density)}
                  >
                    {label(density)}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section class="section">
            <h2>Notes</h2>
            <div class="setting">
              <div class="setting__text">
                <span>Archive</span>
                <small>{() => `${this.notes.count('archive')} archived notes. Deleting them cannot be undone.`}</small>
              </div>
              <button
                type="button"
                class="button--sm danger"
                disabled={() => this.notes.count('archive') === 0}
                onclick={() => this.notes.emptyArchive()}
              >
                Empty archive
              </button>
            </div>
          </section>

          <section class="section">
            <h2>About</h2>
            <p>
              Built with MotifJS on <code>@motifx-community/design-system</code>. This page is loaded on demand: its route
              uses <code>{"control: () => import('./pages/SettingsPage')"}</code>.
            </p>
            <p>
              <a href="https://motifjs.com" target="_blank" rel="noreferrer">
                motifjs.com
              </a>
            </p>
          </section>
        </section>
      </main>
    );
  }
}
