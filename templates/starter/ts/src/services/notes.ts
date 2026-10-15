import { Injectable, reactive } from '@motifx/core';

export interface Note {
  id: number;
  title: string;
  body: string;
  pinned: boolean;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** The three views of the notes: every note that is not archived, the pinned ones, the archive. */
export type Folder = 'notes' | 'pinned' | 'archive';

export const FOLDERS: Record<Folder, { title: string; empty: string }> = {
  notes: { title: 'All notes', empty: 'No notes yet. Write the first one.' },
  pinned: { title: 'Pinned', empty: 'Nothing pinned. Pin a note to keep it on top.' },
  archive: { title: 'Archive', empty: 'The archive is empty.' },
};

const inFolder: Record<Folder, (note: Note) => boolean> = {
  notes: (note) => !note.archived,
  pinned: (note) => note.pinned && !note.archived,
  archive: (note) => note.archived,
};

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const seed = (now: number): Note[] => [
  {
    id: 1,
    title: 'Release checklist',
    body: 'Pin the core version in src/versions.ts.\nnpm run check: typecheck, lint, test, build.\nTag the commit, write the changelog entry.\nPush, watch CI, publish with --tag next first.',
    pinned: true,
    archived: false,
    createdAt: now - 3 * DAY,
    updatedAt: now - 2 * HOUR,
  },
  {
    id: 2,
    title: 'Binding rules',
    body: 'A getter stays live, a plain value is frozen at view() time.\n{state.n} reads a field: live. {n} reads a local: frozen.\nLists need object items and a stable key; rows match by identity.',
    pinned: true,
    archived: false,
    createdAt: now - 9 * DAY,
    updatedAt: now - DAY - 3 * HOUR,
  },
  {
    id: 3,
    title: 'Weekly review',
    body: 'Three services, one scoped page model, no props drilling.\nThe settings page keeps its model alive; nothing is rebuilt when you come back.\nNext: the archive folder and a confirm step before a permanent delete.',
    pinned: false,
    archived: false,
    createdAt: now - 8 * DAY,
    updatedAt: now - 2 * DAY,
  },
  {
    id: 4,
    title: 'Reading list',
    body: 'Rams, Ten principles for good design.\nMüller-Brockmann, Grid systems.\nVignelli canon.\nNorman, The design of everyday things.',
    pinned: false,
    archived: false,
    createdAt: now - 20 * DAY,
    updatedAt: now - 6 * DAY,
  },
  {
    id: 5,
    title: 'Grocery run',
    body: 'Coffee beans, oat milk, rye bread, lemons, olive oil, dark chocolate.',
    pinned: false,
    archived: false,
    createdAt: now - 2 * DAY,
    updatedAt: now - 2 * DAY + HOUR,
  },
  {
    id: 6,
    title: 'Meeting notes, 12 Sept',
    body: 'Agreed: one design system, kits built on it. Open: the Windows preset timing.\nActions: write the starter; design mockups first.',
    pinned: false,
    archived: true,
    createdAt: now - 33 * DAY,
    updatedAt: now - 30 * DAY,
  },
  {
    id: 7,
    title: 'Draft: why no virtual DOM',
    body: 'Components are long-lived objects. State updates touch the nodes that read it, nothing else. Start from the cost model, not from the syntax.',
    pinned: false,
    archived: true,
    createdAt: now - 60 * DAY,
    updatedAt: now - 45 * DAY,
  },
];

/**
 * The notes of the app: one reactive object per note for the life of the
 * session. Every method changes notes in place or splices the list, so the
 * rows, the folder counts and the editor follow without any code of theirs.
 */
@Injectable({ lifetime: 'singleton' })
export class NotesService {
  readonly state = reactive({ items: seed(Date.now()) });
  private nextId = this.state.items.length + 1;

  /** The notes of a folder, pinned first, newest change first; `query` narrows by title and text. */
  list(folder: Folder, query = ''): Note[] {
    const q = query.trim().toLowerCase();
    return this.state.items
      .filter(inFolder[folder])
      .filter((note) => !q || `${note.title}\n${note.body}`.toLowerCase().includes(q))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }

  count(folder: Folder): number {
    return this.state.items.filter(inFolder[folder]).length;
  }

  find(id: number | string): Note | undefined {
    const wanted = Number(id);
    return this.state.items.find((note) => note.id === wanted);
  }

  /** Creates an empty note at the top of the list and returns it (the reactive object the rows read); the editor fills it in. */
  create(): Note {
    const now = Date.now();
    this.state.items.unshift({ id: this.nextId++, title: '', body: '', pinned: false, archived: false, createdAt: now, updatedAt: now });
    return this.state.items[0];
  }

  /** Records a change made in the editor: the row and the folder order follow `updatedAt`. */
  touch(note: Note): void {
    note.updatedAt = Date.now();
  }

  togglePin(note: Note): void {
    note.pinned = !note.pinned;
    this.touch(note);
  }

  archive(note: Note): void {
    note.archived = true;
    note.pinned = false;
    this.touch(note);
  }

  restore(note: Note): void {
    note.archived = false;
    this.touch(note);
  }

  remove(id: number): boolean {
    const index = this.state.items.findIndex((note) => note.id === id);
    if (index < 0) return false;
    this.state.items.splice(index, 1);
    return true;
  }

  /** Deletes every archived note for good. */
  emptyArchive(): number {
    let removed = 0;
    for (let i = this.state.items.length - 1; i >= 0; i--) {
      if (!this.state.items[i].archived) continue;
      this.state.items.splice(i, 1);
      removed++;
    }
    return removed;
  }
}
