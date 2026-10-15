import { Component, motifComponent, useNavigation } from '@motifx/core';
import { text } from '../parts/text';
import { FOLDERS, NotesService } from '../services/notes';

/**
 * A folder with no note open (`/{folder}`). On a wide screen it opens the
 * folder's first note in place of itself; on a phone, where the list and
 * the note take turns, it waits for a tap.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class NoteEmptyPage extends Component {
  notes = this.getService(NotesService);
  nav = useNavigation();

  get folder() {
    return this.nav.meta.folder;
  }

  create() {
    const note = this.notes.create();
    this.context.navigate(`/notes/${note.id}`);
  }

  onMounted() {
    const wide = globalThis.matchMedia?.('(min-width: 40rem)').matches ?? false;
    const first = this.notes.list(this.folder)[0];
    if (wide && first) this.context.navigate(`/${this.folder}/${first.id}`, { replace: true });
  }

  view() {
    return motifComponent('div', (pane) => {
      pane.class.add('pane');
      const toolbar = motifComponent('div', (bar) => {
        bar.class.add('toolbar');
        bar.controls.add(motifComponent('span', (span) => span.class.add('toolbar__spacer')));
      });
      const placeholder = motifComponent('div', (box) => {
        box.class.add('placeholder');
        const message = motifComponent('p', (p) => {
          p.bindings.text(() =>
            this.notes.count(this.folder) ? 'Select a note, or write a new one.' : FOLDERS[this.folder].empty,
          );
        });
        const newNote = motifComponent('button', (button) => {
          button.attr.add({ type: 'button' });
          button.class.add('accent');
          button.motif.on('click', () => this.create());
          button.controls.add(text('New note'));
        });
        box.controls.add(message, newNote);
      });
      pane.controls.add(toolbar, placeholder);
    });
  }
}
