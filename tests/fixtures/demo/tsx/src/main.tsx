import { Application } from '@motifx/core';
// @if router
import { routes } from './routes';
// @endif

const app = Application.CreateBuilder().build();
// @if router
app.useRouter({ routes });
// @else
app.run('#app');
// @endif
// @if devtools
if (import.meta.env.DEV) import('@motifx-community/devtools').then((m) => m.mount());
// @endif
// @if theme=dark
document.documentElement.dataset.theme = 'dark';
// @endif
