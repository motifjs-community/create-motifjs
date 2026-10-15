import { useNavigation } from '@motifx/core';
import { formatDay } from '../format';
import type { Folder, Note } from '../services/notes';

/** One row of the list: a link to the note, marked active while that note is open. */
export function NoteRow(props: { note: Note; folder: Folder }) {
  const nav = useNavigation();
  const { note, folder } = props;
  const open = () => nav.params.id === String(note.id);
  return (
    <a
      rel="router"
      href={`/${folder}/${note.id}`}
      class={() => `row${open() ? ' active' : ''}${note.title.trim() ? '' : ' untitled'}`}
      aria-current={() => (open() ? 'page' : null)}
    >
      <b>
        <i class="pin" aria-label="Pinned" x-display={() => note.pinned && !note.archived}></i>
        <span>{() => note.title.trim() || 'Untitled'}</span>
      </b>
      <time>{() => formatDay(note.updatedAt)}</time>
      <p>{() => note.body.split('\n')[0] || 'No text'}</p>
    </a>
  );
}
