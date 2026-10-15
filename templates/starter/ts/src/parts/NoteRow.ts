import { ComponentBase, motifComponent, useNavigation } from '@motifx/core';
import { formatDay } from '../format';
import type { Folder, Note } from '../services/notes';

/** One row of the list: a link to the note, marked active while that note is open. */
export function NoteRow(props: { note: Note; folder: Folder }) {
  const nav = useNavigation();
  const { note, folder } = props;
  const open = () => nav.params.id === String(note.id);

  return motifComponent('a', (row: ComponentBase) => {
    row.attr.add({ rel: 'router', href: `/${folder}/${note.id}`, 'aria-current': () => (open() ? 'page' : null) });
    row.class.add(() => `row${open() ? ' active' : ''}${note.title.trim() ? '' : ' untitled'}`);

    const title = motifComponent('b', (b: ComponentBase) => {
      const pin = motifComponent('i', {
        preconfig: (i: ComponentBase) => i.bindings.display(() => note.pinned && !note.archived),
        initializeComponent: (i: ComponentBase) => {
          i.class.add('pin');
          i.attr.add({ 'aria-label': 'Pinned' });
        },
      });
      const label = motifComponent('span', (span: ComponentBase) => span.bindings.text(() => note.title.trim() || 'Untitled'));
      b.controls.add(pin, label);
    });
    const when = motifComponent('time', (time: ComponentBase) => time.bindings.text(() => formatDay(note.updatedAt)));
    const preview = motifComponent('p', (p: ComponentBase) => p.bindings.text(() => note.body.split('\n')[0] || 'No text'));

    row.controls.add(title, when, preview);
  });
}
