import type { RouteItem } from '@motifx/core';
import MainLayout from './layouts/MainLayout';
import NotesLayout from './layouts/NotesLayout';
import NoteEmptyPage from './pages/NoteEmptyPage';
import NotePage from './pages/NotePage';
import type { Folder } from './services/notes';

/** A folder route: its list pane stays while the notes under it come and go in its own `RouterView`. */
const folder = (name: Folder): RouteItem => ({
  path: `/${name}`,
  control: NotesLayout,
  meta: { folder: name },
  childs: [
    { path: '/', control: NoteEmptyPage },
    { path: '/{id}', control: NotePage },
  ],
});

export const routes: RouteItem[] = [
  {
    path: '/',
    control: MainLayout,
    childs: [
      { path: '/', redirect: '/notes' },
      folder('notes'),
      folder('pinned'),
      folder('archive'),
      { path: '/settings', control: () => import('./pages/SettingsPage') },
    ],
  },
];
