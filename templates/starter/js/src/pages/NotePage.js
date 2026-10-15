import { Component, motifComponent, motifFragment, reactive, useNavigation } from '@motifx/core';
import { text } from '../parts/text';
import { formatDateTime } from '../format';
import { FOLDERS, NotesService } from '../services/notes';

/** Grows a textarea with its text, so the note reads like a page. */
function autosize(area) {
  area.style.height = 'auto';
  area.style.height = `${area.scrollHeight}px`;
}

/** A small button of the toolbar. */
function toolButton(classes, label, onClick, attrs = {}) {
  return motifComponent('button', (button) => {
    button.attr.add({ type: 'button', ...attrs });
    button.class.add(classes);
    button.motif.on('click', onClick);
    if (typeof label === 'function') button.bindings.text(label);
    else button.controls.add(text(label));
  });
}

/**
 * The editor of one note (`/{folder}/{id}`). Title and text are bound two-way
 * to the note object itself, so the row in the list and the folder counts
 * follow every keystroke; `NotesService.touch` records the time.
 * A fragment root: the element `view()` returns is the component's own element, with no wrapper.
 */
export default class NotePage extends Component {
  notes = this.getService(NotesService);
  nav = useNavigation();
  note = this.notes.find(this.nav.params.id);
  state = reactive({ confirming: false, saved: false });

  get folder() {
    return this.nav.meta.folder;
  }

  edited(note) {
    this.notes.touch(note);
    this.state.saved = true;
  }

  remove(note) {
    this.notes.remove(note.id);
    this.context.navigate(`/${this.folder}`);
  }

  archive(note) {
    if (note.archived) {
      this.notes.restore(note);
      this.context.navigate(`/notes/${note.id}`);
    } else {
      this.notes.archive(note);
      this.context.navigate(`/archive/${note.id}`);
    }
  }

  /** A new note opens with the cursor in its title; the text area starts at the height of its text. */
  onMounted() {
    if (!this.note) return;
    autosize(this.body.element);
    if (!this.note.title && !this.note.body) this.title.element.focus();
  }

  view() {
    const note = this.note;
    return motifComponent('div', (pane) => {
      pane.class.add('pane');
      if (note) pane.controls.add(this.toolbar(note), this.editor(note));
      else pane.controls.add(this.toolbar(), this.missing());
    });
  }

  /** The back link (one pane at a time), then the actions of the note, or the delete confirmation. */
  toolbar(note) {
    return motifComponent('div', (bar) => {
      bar.class.add('toolbar');
      const back = motifComponent('a', (a) => {
        a.attr.add({ rel: 'router', href: `/${this.folder}` });
        a.class.add('button button--sm ghost only-narrow');
        a.controls.add(text(`‹ ${FOLDERS[this.folder].title}`));
      });
      const spacer = motifComponent('span', (span) => span.class.add('toolbar__spacer'));
      bar.controls.add(back, spacer);
      if (!note) return;
      bar.bindings.ternary(
        () => this.state.confirming,
        (frame) => frame.navigate(this.confirmation(note)),
        (frame) => frame.navigate(this.actions(note)),
      );
    });
  }

  actions(note) {
    return motifFragment({
      initializeComponent: (tools) => {
        tools.controls.add(
          toolButton(
            'button--sm ghost',
            () => (note.pinned ? 'Pinned' : 'Pin'),
            () => this.notes.togglePin(note),
            { 'aria-pressed': () => note.pinned },
          ),
          toolButton(
            'button--sm ghost',
            () => (note.archived ? 'Restore' : 'Archive'),
            () => this.archive(note),
          ),
          toolButton('button--sm danger', 'Delete', () => (this.state.confirming = true)),
        );
      },
    });
  }

  confirmation(note) {
    return motifFragment({
      initializeComponent: (tools) => {
        const question = motifComponent('span', (span) => {
          span.class.add('confirm');
          span.controls.add(text('Delete this note for good?'));
        });
        tools.controls.add(
          question,
          toolButton('button--sm danger accent', 'Delete', () => this.remove(note)),
          toolButton('button--sm ghost', 'Cancel', () => (this.state.confirming = false)),
        );
      },
    });
  }

  editor(note) {
    return motifComponent('div', (editor) => {
      editor.class.add('editor');
      const title = motifComponent('input', {
        ref: (field) => (this.title = field),
        initializeComponent: (field) => {
          field.class.add('editor__title');
          field.attr.add({ placeholder: 'Untitled', 'aria-label': 'Title', autocomplete: 'off' });
          field.bindings.model(
            () => note.title,
            (value) => (note.title = value),
          );
          field.motif.on('input', () => this.edited(note));
        },
      });
      const body = motifComponent('textarea', {
        ref: (field) => (this.body = field),
        initializeComponent: (field) => {
          field.class.add('editor__body');
          field.attr.add({ rows: '1', placeholder: 'Start writing…', 'aria-label': 'Text' });
          field.bindings.model(
            () => note.body,
            (value) => (note.body = value),
          );
          field.motif.on('input', (_field, e) => {
            this.edited(note);
            autosize(e.target);
          });
        },
      });
      editor.controls.add(title, this.meta(note), body);
    });
  }

  /** The meta line: when the note was edited, its address, its flags, and "Saved" after a change. */
  meta(note) {
    const flag = (label, shown, className) =>
      motifComponent('span', {
        preconfig: (span) => span.bindings.display(shown),
        initializeComponent: (span) => {
          if (className) span.class.add(className);
          span.controls.add(text(label));
        },
      });
    return motifComponent('div', (meta) => {
      meta.class.add('meta');
      const edited = motifComponent('span', (span) =>
        span.bindings.text(() => `Edited ${formatDateTime(note.updatedAt)}`),
      );
      const address = motifComponent('span', (span) => span.controls.add(text(`/notes/${note.id}`)));
      meta.controls.add(
        edited,
        address,
        flag('Pinned', () => note.pinned),
        flag('Archived', () => note.archived),
        flag('Saved', () => this.state.saved, 'saved'),
      );
    });
  }

  missing() {
    return motifComponent('div', (placeholder) => {
      placeholder.class.add('placeholder');
      const message = motifComponent('p', (p) =>
        p.controls.add(text('There is no note with this id. It may have been deleted.')),
      );
      const all = motifComponent('a', (a) => {
        a.attr.add({ rel: 'router', href: '/notes' });
        a.class.add('button');
        a.controls.add(text('All notes'));
      });
      placeholder.controls.add(message, all);
    });
  }
}
