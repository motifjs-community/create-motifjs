import MainLayout from './layouts/MainLayout';
import NotesLayout from './layouts/NotesLayout';
import NoteEmptyPage from './pages/NoteEmptyPage';
import NotePage from './pages/NotePage';

/** A folder route: its list pane stays while the notes under it come and go in its own `RouterView`. */
const folder = (name) => ({
  path: `/${name}`,
  control: NotesLayout,
  meta: { folder: name },
  childs: [
    { path: '/', control: NoteEmptyPage },
    { path: '/{id}', control: NotePage },
  ],
});

export const routes = [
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
