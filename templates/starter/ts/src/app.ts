import { Application } from '@motifx/core';
import NotFoundPage from './pages/NotFoundPage';
import { routes } from './routes';
import { SettingsService } from './services/settings';

export function createApp(): Application {
  const builder = Application.CreateBuilder();
  // Registered here, not by its page: the settings page loads on demand, the stored theme applies from the first page.
  builder.services.addSingleton(SettingsService, { useClass: SettingsService, startup: true });
  const app = builder.build();
  app.useDevelopment(import.meta.env.DEV);
  app.useRouter({
    routes,
    mode: 'history',
    fallbacks: { notFound: NotFoundPage },
  });
  return app;
}
