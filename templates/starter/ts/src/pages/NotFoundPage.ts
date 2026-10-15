import { ComponentBase, motifComponent, useNavigation } from '@motifx/core';
import { text } from '../parts/text';

/** The router's `notFound` fallback, rendered inside the app frame. */
export default function NotFoundPage() {
  const nav = useNavigation();
  return motifComponent('main', (main: ComponentBase) => {
    main.class.add('detail');
    const toolbar = motifComponent('div', (bar: ComponentBase) => {
      bar.class.add('toolbar');
      bar.controls.add(motifComponent('span', (span: ComponentBase) => span.class.add('toolbar__spacer')));
    });
    const page = motifComponent('section', (page: ComponentBase) => {
      page.class.add('page');
      const heading = motifComponent('h1', (h1: ComponentBase) => h1.controls.add(text('Page not found')));
      const lead = motifComponent('p', (p: ComponentBase) => {
        p.class.add('lead');
        const address = motifComponent('code', (code: ComponentBase) => code.bindings.text(() => nav.params.path));
        p.controls.add(text('Nothing lives at '), address, text('.'));
      });
      const all = motifComponent('a', (a: ComponentBase) => {
        a.attr.add({ rel: 'router', href: '/notes' });
        a.class.add('button');
        a.controls.add(text('All notes'));
      });
      page.controls.add(heading, lead, all);
    });
    main.controls.add(toolbar, page);
  });
}
