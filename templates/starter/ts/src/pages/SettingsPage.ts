import { Component, ComponentBase, motifComponent } from '@motifx/core';
import { text } from '../parts/text';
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
    return motifComponent('main', (main: ComponentBase) => {
      main.class.add('detail');
      const toolbar = motifComponent('div', (bar: ComponentBase) => {
        bar.class.add('toolbar');
        bar.controls.add(motifComponent('span', (span: ComponentBase) => span.class.add('toolbar__spacer')));
      });
      const page = motifComponent('section', (page: ComponentBase) => {
        page.class.add('page');
        const heading = motifComponent('h1', (h1: ComponentBase) => h1.controls.add(text('Settings')));
        const lead = motifComponent('p', (p: ComponentBase) => {
          p.class.add('lead');
          p.controls.add(text('Kept in '), code('SettingsService'), text(' and written to '), code('localStorage'), text('; the design system reads them as attributes on '), code('<html>'), text('.'));
        });
        page.controls.add(heading, lead, this.appearance(), this.housekeeping(), this.about());
      });
      main.controls.add(toolbar, page);
    });
  }

  private appearance() {
    return section('Appearance', [
      setting('Theme', 'System follows your operating system.', this.segmented('Theme', THEMES, (theme: Theme) => this.settings.state.theme === theme, (theme: Theme) => this.settings.setTheme(theme))),
      setting('Density', 'Compact shrinks every control, bar and row.', this.segmented('Density', DENSITIES, (density: Density) => this.settings.state.density === density, (density: Density) => this.settings.setDensity(density))),
    ]);
  }

  /** A row of choices, one pressed. */
  private segmented<T extends string>(ariaLabel: string, options: readonly T[], isChosen: (option: T) => boolean, choose: (option: T) => void) {
    return motifComponent('div', (seg: ComponentBase) => {
      seg.class.add('seg');
      seg.attr.add({ role: 'group', 'aria-label': ariaLabel });
      for (const option of options) {
        const button = motifComponent('button', (button: ComponentBase) => {
          button.attr.add({ type: 'button', 'aria-pressed': () => isChosen(option) });
          button.motif.on('click', () => choose(option));
          button.controls.add(text(label(option)));
        });
        seg.controls.add(button);
      }
    });
  }

  private housekeeping() {
    const empty = motifComponent('button', (button: ComponentBase) => {
      button.attr.add({ type: 'button', disabled: () => this.notes.count('archive') === 0 });
      button.class.add('button--sm danger');
      button.motif.on('click', () => this.notes.emptyArchive());
      button.controls.add(text('Empty archive'));
    });
    return section('Notes', [
      setting('Archive', () => `${this.notes.count('archive')} archived notes. Deleting them cannot be undone.`, empty),
    ]);
  }

  private about() {
    const intro = motifComponent('p', (p: ComponentBase) => {
      p.controls.add(text('Built with MotifJS on '), code('@motifx-community/design-system'), text('. This page is loaded on demand: its route uses '), code("control: () => import('./pages/SettingsPage')"), text('.'));
    });
    const link = motifComponent('p', (p: ComponentBase) => {
      const a = motifComponent('a', (a: ComponentBase) => {
        a.attr.add({ href: 'https://motifjs.com', target: '_blank', rel: 'noreferrer' });
        a.controls.add(text('motifjs.com'));
      });
      p.controls.add(a);
    });
    return section('About', [intro, link]);
  }
}

/** A titled block of the page. */
function section(title: string, children: ComponentBase[]) {
  return motifComponent('section', (section: ComponentBase) => {
    section.class.add('section');
    const heading = motifComponent('h2', (h2: ComponentBase) => h2.controls.add(text(title)));
    section.controls.add(heading, ...children);
  });
}

/** One setting: its name and help on the left, the control on the right. */
function setting(name: string, help: string | (() => string), control: ComponentBase) {
  return motifComponent('div', (row: ComponentBase) => {
    row.class.add('setting');
    const caption = motifComponent('div', (caption: ComponentBase) => {
      caption.class.add('setting__text');
      const label = motifComponent('span', (span: ComponentBase) => span.controls.add(text(name)));
      const small = motifComponent('small', (small: ComponentBase) => {
        if (typeof help === 'function') small.bindings.text(help);
        else small.controls.add(text(help));
      });
      caption.controls.add(label, small);
    });
    row.controls.add(caption, control);
  });
}

function code(value: string) {
  return motifComponent('code', (code: ComponentBase) => code.controls.add(text(value)));
}
