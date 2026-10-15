import { Component, RouterLink, RouterView, useNavigation } from '@motifx/core';
import { NotesService } from '../services/notes';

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
    return (
      <div
        class="app"
        data-layout={() => (this.nav.meta.folder ? 'notes' : 'page')}
        data-pane={() => (this.nav.meta.folder && !this.nav.params.id ? 'list' : 'detail')}
      >
        <aside class="side">
          <a rel="router" href="/notes" class="brand">
            <svg class="brand__mark" viewBox="0 0 236 236" aria-hidden="true">
              <path class="brand__mark-accent" d="M118 0 236 118 174 118 118 62 62 118 0 118Z" />
              <path d="M118 236 0 118 62 118 118 174 174 118 236 118Z" />
            </svg>
            Starter
          </a>
          <div class="side__group">
            <h2 class="side__label">Notes</h2>
            <nav class="nav" aria-label="Folders">
              <RouterLink to="/notes" activeClass="active">
                All notes <span class="badge">{() => this.notes.count('notes')}</span>
              </RouterLink>
              <RouterLink to="/pinned" activeClass="active">
                Pinned <span class="badge">{() => this.notes.count('pinned')}</span>
              </RouterLink>
              <RouterLink to="/archive" activeClass="active">
                Archive <span class="badge">{() => this.notes.count('archive')}</span>
              </RouterLink>
            </nav>
          </div>
          <div class="side__group">
            <h2 class="side__label">App</h2>
            <nav class="nav" aria-label="App">
              <RouterLink to="/settings" activeClass="active">
                Settings
              </RouterLink>
            </nav>
          </div>
          <div class="side__foot">
            <div class="status">
              <span class="status__dot" aria-hidden="true"></span>
              Built with MotifJS
            </div>
          </div>
        </aside>
        <RouterView class="outlet" />
      </div>
    );
  }
}
