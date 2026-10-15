import { Application } from '@motifx/core';
import NotFoundPage from './pages/NotFoundPage';
import { routes } from './routes';

export function createApp(): Application {
  const app = Application.CreateBuilder().build();
  app.useDevelopment(import.meta.env.DEV);
  app.useRouter({
    routes,
    mode: 'history',
    fallbacks: { notFound: NotFoundPage },
  });
  return app;
}
