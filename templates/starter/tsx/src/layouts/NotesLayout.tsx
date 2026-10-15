import { Component, RouterView, reactive, useNavigation } from '@motifx/core';
import { NoteRow } from '../parts/NoteRow';
import { FOLDERS, NotesService, type Folder } from '../services/notes';

/**
 * One folder (`/notes`, `/pinned`, `/archive`): the list pane with its search
 * box, and the outlet the note pages render into. The route's `meta.folder`
 * says which folder; the list pane stays while the notes under it change.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class NotesLayout extends Component {
  notes = this.getService(NotesService)!;
  nav = useNavigation();
  state = reactive({ query: '' });
  search!: Component<HTMLInputElement>;

  get folder(): Folder {
    return this.nav.meta.folder as Folder;
  }

  /** The rows on screen: the folder's notes, narrowed by the search box. */
  get visible() {
    return this.notes.list(this.folder, this.state.query);
  }

  create() {
    const note = this.notes.create();
    this.context.navigate(`/notes/${note.id}`);
  }

  /** `/` focuses the search box from anywhere on the page, unless a field is being typed in. */
  override onMounted() {
    const focusSearch = (e: KeyboardEvent) => {
      if (e.key !== '/' || /^(INPUT|TEXTAREA)$/.test((document.activeElement as HTMLElement | null)?.tagName ?? '')) return;
      e.preventDefault();
      this.search.element.focus();
    };
    document.addEventListener('keydown', focusSearch);
    this.motif.setDisposable(() => document.removeEventListener('keydown', focusSearch));
  }

  override view() {
    return (
      <div class="notes">
        <section class="list" aria-label="Notes list">
          <div class="list__head">
            <h2>{() => FOLDERS[this.folder].title}</h2>
            <button type="button" class="button--sm accent" onclick={() => this.create()}>
              New note
            </button>
          </div>
          <div class="search">
            <input
              ref={this.search}
              type="search"
              placeholder="Search notes"
              aria-label="Search notes"
              autocomplete="off"
              x-model={() => this.state.query}
            />
            <kbd>/</kbd>
          </div>
          <div class="rows">
            {this.visible.map((note) => (
              <NoteRow key={note.id} note={note} folder={this.folder} />
            ))}
            <p class="list__empty" x-display={() => this.visible.length === 0}>
              {() => (this.state.query.trim() ? 'No note matches your search.' : FOLDERS[this.folder].empty)}
            </p>
          </div>
        </section>
        <main class="detail">
          <RouterView class="outlet" />
        </main>
      </div>
    );
  }
}
