import { Component, ComponentBase, RouterLink, RouterView, motifComponent, useNavigation } from '@motifx/core';
import { text } from '../parts/text';
import { NotesService, type Folder } from '../services/notes';

/**
 * The app frame: the sidebar (folders, settings) and the outlet the folder
 * layouts and pages render into. `data-layout` and `data-pane` tell the
 * stylesheet which panes are on screen; both follow the route.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class MainLayout extends Component {
  notes = this.getService(NotesService)!;
  nav = useNavigation();

  override view() {
    return motifComponent('div', (app: ComponentBase) => {
      app.class.add('app');
      app.attr.add({
        'data-layout': () => (this.nav.meta.folder ? 'notes' : 'page'),
        'data-pane': () => (this.nav.meta.folder && !this.nav.params.id ? 'list' : 'detail'),
      });
      app.controls.add(this.sidebar(), motifComponent(RouterView, { class: 'outlet' }));
    });
  }

  private sidebar() {
    return motifComponent('aside', (side: ComponentBase) => {
      side.class.add('side');
      side.controls.add(
        this.brand(),
        this.group('Notes', 'Folders', [
          this.folderLink('notes', 'All notes'),
          this.folderLink('pinned', 'Pinned'),
          this.folderLink('archive', 'Archive'),
        ]),
        this.group('App', 'App', [motifComponent(RouterLink, { to: '/settings', activeClass: 'active', childs: [text('Settings')] })]),
        this.foot(),
      );
    });
  }

  private brand() {
    return motifComponent('a', (brand: ComponentBase) => {
      brand.attr.add({ rel: 'router', href: '/notes' });
      brand.class.add('brand');
      // The mark, inline so it follows the app's theme: the top half in the accent, the rest in the text colour.
      const mark = motifComponent('svg', {
        options: { isSvg: true },
        initializeComponent: (svg: ComponentBase) => {
          svg.class.add('brand__mark');
          svg.attr.add({ viewBox: '0 0 236 236', 'aria-hidden': 'true' });
          const top = motifComponent('path', {
            options: { isSvg: true },
            initializeComponent: (path: ComponentBase) => {
              path.class.add('brand__mark-accent');
              path.attr.add({ d: 'M118 0 236 118 174 118 118 62 62 118 0 118Z' });
            },
          });
          const bottom = motifComponent('path', {
            options: { isSvg: true },
            initializeComponent: (path: ComponentBase) => path.attr.add({ d: 'M118 236 0 118 62 118 118 174 174 118 236 118Z' }),
          });
          svg.controls.add(top, bottom);
        },
      });
      brand.controls.add(mark, text('Starter'));
    });
  }

  /** A labelled group of links in the sidebar. */
  private group(label: string, ariaLabel: string, links: ComponentBase[]) {
    return motifComponent('div', (group: ComponentBase) => {
      group.class.add('side__group');
      const heading = motifComponent('h2', (h2: ComponentBase) => {
        h2.class.add('side__label');
        h2.controls.add(text(label));
      });
      const nav = motifComponent('nav', (nav: ComponentBase) => {
        nav.class.add('nav');
        nav.attr.add({ 'aria-label': ariaLabel });
        nav.controls.add(...links);
      });
      group.controls.add(heading, nav);
    });
  }

  /** A folder link with its live count. */
  private folderLink(folder: Folder, label: string) {
    const badge = motifComponent('span', (span: ComponentBase) => {
      span.class.add('badge');
      span.bindings.text(() => String(this.notes.count(folder)));
    });
    return motifComponent(RouterLink, { to: `/${folder}`, activeClass: 'active', childs: [text(`${label} `), badge] });
  }

  private foot() {
    return motifComponent('div', (foot: ComponentBase) => {
      foot.class.add('side__foot');
      const status = motifComponent('div', (status: ComponentBase) => {
        status.class.add('status');
        const dot = motifComponent('span', (span: ComponentBase) => {
          span.class.add('status__dot');
          span.attr.add({ 'aria-hidden': 'true' });
        });
        status.controls.add(dot, text('Built with MotifJS'));
      });
      foot.controls.add(status);
    });
  }
}
