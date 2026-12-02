import { sailingHeadline } from './brand';
import { el } from './hic/dom';
import { plainRequested } from './hic/support';
import { plates } from './plates';
import type { PlateContext } from './plates';

export function mountShell(root: HTMLElement, ctx: PlateContext): void {
  const { brand, supported } = ctx;
  const plain = plainRequested();
  root.replaceChildren();
  root.append(el('a', { class: 'ql-skip', href: '#sailing' }, 'Skip to the next sailing'));

  if (!supported) {
    root.append(el('p', { class: 'ql-banner', role: 'status' }, plain ? brand.plain : brand.fallback));
  }

  const nav = el('nav', { class: 'ql-nav', 'aria-label': 'On this board' });
  for (const plate of plates) nav.append(el('a', { href: `#${plate.id}` }, plate.nav));

  root.append(
    el(
      'header',
      { class: 'ql-header ql-wrap' },
      el('div', { class: 'ql-brandline' }, el('a', { class: 'ql-logo', href: '#sailing' }, brand.name), el('p', undefined, `${brand.harbour}, ${brand.city}`)),
      nav,
    ),
  );

  const main = el('main', { id: 'main' });
  plates.forEach((plate, index) => {
    const copy = brand.plates[plate.id];
    const heading = el(index === 0 ? 'h1' : 'h2', undefined, index === 0 ? sailingHeadline(brand.sailings[0]!) : (copy?.title ?? plate.nav));
    const section = el(
      'section',
      { id: plate.id, class: `ql-band ql-${plate.tone}${index === 0 ? ' ql-hero' : ''}` },
      el(
        'div',
        { class: 'ql-wrap' },
        el(
          'div',
          { class: plate.layout === 'split' ? 'ql-split' : 'ql-stack' },
          el(
            'div',
            { class: 'ql-copy' },
            heading,
            el('p', { class: 'ql-lede' }, copy?.lede ?? ''),
            el('div', { class: 'ql-controls' }),
            el('div', { class: 'ql-meta' }),
          ),
          el('div', { class: 'ql-stage' }),
        ),
      ),
    );
    main.append(section);
    plate.mount(section, ctx);
  });
  root.append(main);
  root.append(
    el(
      'footer',
      { class: 'ql-footer ql-wrap' },
      el('p', undefined, `${brand.name} · ${brand.harbour} · ${brand.phone}`),
      el('p', undefined, brand.developer),
    ),
  );
}
