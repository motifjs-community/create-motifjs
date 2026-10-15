import '@motifx-community/design-system/styles.css';
import './styles.css';
import { createApp } from './app';

const app = createApp();
app.run('#app');
// @if devtools

if (import.meta.env.DEV) import('@motifx-community/devtools').then((m) => m.mount());
// @endif
