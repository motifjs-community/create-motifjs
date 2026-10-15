import { describe, expect, it } from 'vitest';
import { NotesService } from '../src/services/notes';

describe('NotesService', () => {
  it('starts with the seed notes in three folders', () => {
    const notes = new NotesService();
    expect(notes.count('notes')).toBe(5);
    expect(notes.count('pinned')).toBe(2);
    expect(notes.count('archive')).toBe(2);
    expect(notes.find(1)?.title).toBe('Release checklist');
  });

  it('lists a folder pinned first, then by the latest change', () => {
    const notes = new NotesService();
    const titles = notes.list('notes').map((note) => note.title);
    expect(titles.slice(0, 2)).toEqual(['Release checklist', 'Binding rules']);
    expect(titles).toHaveLength(5);
    expect(notes.list('archive').map((note) => note.id)).toEqual([6, 7]);
  });

  it('narrows a folder by a search in title and text, ignoring case', () => {
    const notes = new NotesService();
    expect(notes.list('notes', 'GROCERY').map((note) => note.id)).toEqual([5]);
    expect(notes.list('notes', 'virtual DOM')).toEqual([]);
    expect(notes.list('archive', 'virtual DOM').map((note) => note.id)).toEqual([7]);
    expect(notes.list('notes', '   ')).toHaveLength(5);
  });

  it('creates an empty note at the top with a new id', () => {
    const notes = new NotesService();
    const note = notes.create();
    expect(note).toMatchObject({ id: 8, title: '', body: '', pinned: false, archived: false });
    expect(notes.state.items[0]).toBe(note);
    expect(notes.count('notes')).toBe(6);
    expect(new Set(notes.state.items.map((n) => n.id)).size).toBe(8);
  });

  it('finds a note by an id taken from a route parameter', () => {
    const notes = new NotesService();
    expect(notes.find('2')?.title).toBe('Binding rules');
    expect(notes.find('99')).toBeUndefined();
  });

  it('records a change, pins, archives and restores in place', () => {
    const notes = new NotesService();
    const note = notes.find(3)!;
    const before = note.updatedAt;
    notes.touch(note);
    expect(note.updatedAt).toBeGreaterThan(before);

    notes.togglePin(note);
    expect(note.pinned).toBe(true);
    expect(notes.count('pinned')).toBe(3);

    notes.archive(note);
    expect(note).toMatchObject({ archived: true, pinned: false });
    expect(notes.count('notes')).toBe(4);
    expect(notes.count('archive')).toBe(3);

    notes.restore(note);
    expect(note.archived).toBe(false);
    expect(notes.count('notes')).toBe(5);
  });

  it('removes a note by id and empties the archive', () => {
    const notes = new NotesService();
    expect(notes.remove(2)).toBe(true);
    expect(notes.find(2)).toBeUndefined();
    expect(notes.remove(2)).toBe(false);

    expect(notes.emptyArchive()).toBe(2);
    expect(notes.count('archive')).toBe(0);
    expect(notes.state.items).toHaveLength(4);
  });
});
