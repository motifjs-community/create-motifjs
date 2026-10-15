import { useNavigation } from '@motifx/core';

/** The router's `notFound` fallback, rendered inside the app frame. */
export default function NotFoundPage() {
  const nav = useNavigation();
  return (
    <main class="detail">
      <div class="toolbar">
        <span class="toolbar__spacer"></span>
      </div>
      <section class="page">
        <h1>Page not found</h1>
        <p class="lead">
          Nothing lives at <code>{() => nav.params.path}</code>.
        </p>
        <a rel="router" href="/notes" class="button">
          All notes
        </a>
      </section>
    </main>
  );
}
