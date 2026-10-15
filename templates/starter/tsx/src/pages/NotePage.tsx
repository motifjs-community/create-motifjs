import { Component, reactive, useNavigation } from '@motifx/core';
import { formatDateTime } from '../format';
import { FOLDERS, NotesService, type Folder, type Note } from '../services/notes';

/** Grows a textarea with its text, so the note reads like a page. */
function autosize(area: HTMLTextAreaElement) {
  area.style.height = 'auto';
  area.style.height = `${area.scrollHeight}px`;
}

/**
 * The editor of one note (`/{folder}/{id}`). Title and text are bound two-way
 * to the note object itself, so the row in the list and the folder counts
 * follow every keystroke; `NotesService.touch` records the time.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class NotePage extends Component {
  notes = this.getService(NotesService)!;
  nav = useNavigation();
  note = this.notes.find(this.nav.params.id);
  state = reactive({ confirming: false, saved: false });
  title!: Component<HTMLInputElement>;
  body!: Component<HTMLTextAreaElement>;

  get folder(): Folder {
    return this.nav.meta.folder as Folder;
  }

  edited(note: Note) {
    this.notes.touch(note);
    this.state.saved = true;
  }

  remove(note: Note) {
    this.notes.remove(note.id);
    this.context.navigate(`/${this.folder}`);
  }

  archive(note: Note) {
    if (note.archived) {
      this.notes.restore(note);
      this.context.navigate(`/notes/${note.id}`);
    } else {
      this.notes.archive(note);
      this.context.navigate(`/archive/${note.id}`);
    }
  }

  /** A new note opens with the cursor in its title; the text area starts at the height of its text. */
  override onMounted() {
    if (!this.note) return;
    autosize(this.body.element);
    if (!this.note.title && !this.note.body) this.title.element.focus();
  }

  override view() {
    const note = this.note;
    if (!note) {
      return (
        <div class="pane">
          <div class="toolbar">
            <a rel="router" href={`/${this.folder}`} class="button button--sm ghost only-narrow">
              ‹ {FOLDERS[this.folder].title}
            </a>
            <span class="toolbar__spacer"></span>
          </div>
          <div class="placeholder">
            <p>There is no note with this id. It may have been deleted.</p>
            <a rel="router" href="/notes" class="button">
              All notes
            </a>
          </div>
        </div>
      );
    }
    return (
      <div class="pane">
        <div class="toolbar">
          <a rel="router" href={`/${this.folder}`} class="button button--sm ghost only-narrow">
            ‹ {FOLDERS[this.folder].title}
          </a>
          <span class="toolbar__spacer"></span>
          {this.state.confirming ? (
            <>
              <span class="confirm">Delete this note for good?</span>
              <button type="button" class="button--sm danger accent" onclick={() => this.remove(note)}>
                Delete
              </button>
              <button type="button" class="button--sm ghost" onclick={() => (this.state.confirming = false)}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button type="button" class="button--sm ghost" aria-pressed={() => note.pinned} onclick={() => this.notes.togglePin(note)}>
                {() => (note.pinned ? 'Pinned' : 'Pin')}
              </button>
              <button type="button" class="button--sm ghost" onclick={() => this.archive(note)}>
                {() => (note.archived ? 'Restore' : 'Archive')}
              </button>
              <button type="button" class="button--sm danger" onclick={() => (this.state.confirming = true)}>
                Delete
              </button>
            </>
          )}
        </div>
        <div class="editor">
          <input
            ref={this.title}
            class="editor__title"
            placeholder="Untitled"
            aria-label="Title"
            autocomplete="off"
            x-model={() => note.title}
            oninput={() => this.edited(note)}
          />
          <div class="meta">
            <span>{() => `Edited ${formatDateTime(note.updatedAt)}`}</span>
            <span>{`/notes/${note.id}`}</span>
            <span x-display={() => note.pinned}>Pinned</span>
            <span x-display={() => note.archived}>Archived</span>
            <span class="saved" x-display={() => this.state.saved}>
              Saved
            </span>
          </div>
          <textarea
            ref={this.body}
            class="editor__body"
            rows="1"
            placeholder="Start writing…"
            aria-label="Text"
            x-model={() => note.body}
            oninput={(e) => {
              this.edited(note);
              autosize(e.target as HTMLTextAreaElement);
            }}
          ></textarea>
        </div>
      </div>
    );
  }
}
