import { Component, useNavigation } from '@motifx/core';
import { FOLDERS, NotesService, type Folder } from '../services/notes';

/**
 * A folder with no note open (`/{folder}`). On a wide screen it opens the
 * folder's first note in place of itself; on a phone, where the list and
 * the note take turns, it waits for a tap.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class NoteEmptyPage extends Component {
  notes = this.getService(NotesService)!;
  nav = useNavigation();

  get folder(): Folder {
    return this.nav.meta.folder as Folder;
  }

  create() {
    const note = this.notes.create();
    this.context.navigate(`/notes/${note.id}`);
  }

  override onMounted() {
    const wide = globalThis.matchMedia?.('(min-width: 40rem)').matches ?? false;
    const first = this.notes.list(this.folder)[0];
    if (wide && first) this.context.navigate(`/${this.folder}/${first.id}`, { replace: true });
  }

  override view() {
    return (
      <div class="pane">
        <div class="toolbar">
          <span class="toolbar__spacer"></span>
        </div>
        <div class="placeholder">
          <p>{() => (this.notes.count(this.folder) ? 'Select a note, or write a new one.' : FOLDERS[this.folder].empty)}</p>
          <button type="button" class="accent" onclick={() => this.create()}>
            New note
          </button>
        </div>
      </div>
    );
  }
}
