import { Component, RouterView, motifComponent, reactive, useNavigation } from '@motifx/core';
import { text } from '../parts/text';
import { NoteRow } from '../parts/NoteRow';
import { FOLDERS, NotesService } from '../services/notes';

/**
 * One folder (`/notes`, `/pinned`, `/archive`): the list pane with its search
 * box, and the outlet the note pages render into. The route's `meta.folder`
 * says which folder; the list pane stays while the notes under it change.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class NotesLayout extends Component {
  notes = this.getService(NotesService);
  nav = useNavigation();
  state = reactive({ query: '' });

  get folder() {
    return this.nav.meta.folder;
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
  onMounted() {
    const focusSearch = (e) => {
      if (e.key !== '/' || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '')) return;
      e.preventDefault();
      this.search.element.focus();
    };
    document.addEventListener('keydown', focusSearch);
    this.motif.setDisposable(() => document.removeEventListener('keydown', focusSearch));
  }

  view() {
    return motifComponent('div', (root) => {
      root.class.add('notes');
      const detail = motifComponent('main', (main) => {
        main.class.add('detail');
        main.controls.add(motifComponent(RouterView, { class: 'outlet' }));
      });
      root.controls.add(this.listPane(), detail);
    });
  }

  listPane() {
    return motifComponent('section', (list) => {
      list.class.add('list');
      list.attr.add({ 'aria-label': 'Notes list' });
      list.controls.add(this.head(), this.searchBox(), this.rows());
    });
  }

  head() {
    return motifComponent('div', (head) => {
      head.class.add('list__head');
      const title = motifComponent('h2', (h2) => {
        h2.bindings.text(() => FOLDERS[this.folder].title);
      });
      const newNote = motifComponent('button', (button) => {
        button.attr.add({ type: 'button' });
        button.class.add('button--sm accent');
        button.motif.on('click', () => this.create());
        button.controls.add(text('New note'));
      });
      head.controls.add(title, newNote);
    });
  }

  searchBox() {
    return motifComponent('div', (box) => {
      box.class.add('search');
      const input = motifComponent('input', {
        ref: (field) => (this.search = field),
        initializeComponent: (field) => {
          field.attr.add({
            type: 'search',
            placeholder: 'Search notes',
            'aria-label': 'Search notes',
            autocomplete: 'off',
          });
          field.bindings.model(
            () => this.state.query,
            (value) => (this.state.query = value),
          );
        },
      });
      const hint = motifComponent('kbd', (kbd) => kbd.controls.add(text('/')));
      box.controls.add(input, hint);
    });
  }

  rows() {
    return motifComponent('div', (rows) => {
      rows.class.add('rows');
      // A fragment that holds one NoteRow per visible note; rows follow the note objects.
      const list = new Component({
        initializeComponent: (holder) => {
          holder.bindings.list(
            () => this.visible,
            (note) => motifComponent(NoteRow, { indexkey: () => note.id, note, folder: this.folder }),
          );
        },
      });
      const empty = motifComponent('p', {
        preconfig: (p) => p.bindings.display(() => this.visible.length === 0),
        initializeComponent: (p) => {
          p.class.add('list__empty');
          p.bindings.text(() =>
            this.state.query.trim() ? 'No note matches your search.' : FOLDERS[this.folder].empty,
          );
        },
      });
      rows.controls.add(list, empty);
    });
  }
}
