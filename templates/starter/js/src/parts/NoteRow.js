import { motifComponent, useNavigation } from '@motifx/core';
import { formatDay } from '../format';

/** One row of the list: a link to the note, marked active while that note is open. */
export function NoteRow(props) {
  const nav = useNavigation();
  const { note, folder } = props;
  const open = () => nav.params.id === String(note.id);

  return motifComponent('a', (row) => {
    row.attr.add({ rel: 'router', href: `/${folder}/${note.id}`, 'aria-current': () => (open() ? 'page' : null) });
    row.class.add(() => `row${open() ? ' active' : ''}${note.title.trim() ? '' : ' untitled'}`);

    const title = motifComponent('b', (b) => {
      const pin = motifComponent('i', {
        preconfig: (i) => i.bindings.display(() => note.pinned && !note.archived),
        initializeComponent: (i) => {
          i.class.add('pin');
          i.attr.add({ 'aria-label': 'Pinned' });
        },
      });
      const label = motifComponent('span', (span) => span.bindings.text(() => note.title.trim() || 'Untitled'));
      b.controls.add(pin, label);
    });
    const when = motifComponent('time', (time) => time.bindings.text(() => formatDay(note.updatedAt)));
    const preview = motifComponent('p', (p) => p.bindings.text(() => note.body.split('\n')[0] || 'No text'));

    row.controls.add(title, when, preview);
  });
}
