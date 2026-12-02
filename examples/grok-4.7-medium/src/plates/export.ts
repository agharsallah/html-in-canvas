import { el } from '../hic/dom';
import { drawable2d } from '../hic/measure';
import { listenPaint, requestPaint } from '../hic/paint';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

const MARK = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
  <rect width="240" height="160" fill="#f7fbf8"/>
  <circle cx="120" cy="74" r="36" fill="#f0b429" stroke="#1a2e28" stroke-width="6"/>
  <rect x="108" y="28" width="24" height="26" rx="2" fill="#1a2e28"/>
</svg>`;

export const exportPlate: Plate = {
  id: 'export',
  nav: 'Export',
  layout: 'stack',
  tone: 'foam',
  mount(section, { brand, supported, registry }) {
    const { stage, controls, meta } = slots(section);
    const markUrl = URL.createObjectURL(new Blob([MARK], { type: 'image/svg+xml' }));
    const photo = 'https://picsum.photos/id/1015/240/160';
    const own = el('img', { id: 'export-mark', class: 'ql-export-img', alt: 'North Quay buoy mark', src: markUrl, drawable: '' });
    const foreign = el('img', {
      id: 'export-photo',
      class: 'ql-export-img',
      alt: 'Harbour photograph from another site',
      src: photo,
      drawable: '',
      referrerpolicy: 'no-referrer',
    });
    const caption = el(
      'figcaption',
      { id: 'export-caption', class: 'ql-export-caption', drawable: '' },
      'The mark is ours. The photograph is left out of the canvas.',
    );
    const figure = el('figure', { class: 'ql-export-figure' }, own, foreign, caption);
    stage.append(figure);

    if (supported) {
      const pageOwn = el('img', { class: 'ql-export-img', alt: 'North Quay buoy mark, in the page', src: markUrl });
      const pageForeign = el('img', { class: 'ql-export-img', alt: 'The same harbour photograph, in the page', src: photo, referrerpolicy: 'no-referrer' });
      const row = el('div', { class: 'ql-export-row' });
      stage.replaceWith(row);
      row.append(el('div', undefined, el('p', { class: 'ql-ticket-kicker' }, 'In the page'), pageOwn, pageForeign), stage);
    }

    let canvasRef: HTMLCanvasElement | null = null;
    const save = el('button', { class: 'ql-button', type: 'button' }, 'Save the ticket as an image');
    const savePreview = el('button', { class: 'ql-button ql-button-quiet', type: 'button' }, 'Save this preview');
    controls.append(save, savePreview);
    const status = el('p', { class: 'ql-quiet', role: 'status' }, '');
    meta.append(status);

    const lists = el(
      'div',
      { class: 'ql-policy' },
      el('div', undefined, el('h3', undefined, 'Kept'), el('ul', undefined, ...brand.privacy.included.map((item) => el('li', undefined, item)))),
      el('div', undefined, el('h3', undefined, 'Left out'), el('ul', undefined, ...brand.privacy.leftOut.map((item) => el('li', undefined, item)))),
    );
    meta.append(lists);

    const download = (canvas: HTMLCanvasElement | null, filename: string) => {
      if (!canvas) {
        status.textContent = 'That canvas is not drawn in this browser.';
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob) {
          status.textContent = 'The browser did not return an image.';
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = el('a', { href: url, download: filename });
        link.click();
        URL.revokeObjectURL(url);
        status.textContent = `Saved ${filename}.`;
      });
    };
    save.addEventListener('click', () => download(registry.slipCanvas, 'quayline-ticket.png'));
    savePreview.addEventListener('click', () => download(canvasRef, 'quayline-preview.png'));

    const canvas = hostCanvas(stage, supported, 'ql-canvas-export');
    if (!canvas) {
      return () => URL.revokeObjectURL(markUrl);
    }
    canvasRef = canvas;
    const context = drawable2d(canvas);
    if (!context) return () => URL.revokeObjectURL(markUrl);
    let size: CanvasSize | null = null;
    const redraw = () => requestPaint(canvas);
    own.addEventListener('load', redraw);
    foreign.addEventListener('load', redraw);
    foreign.addEventListener('error', () => {
      status.textContent = 'The comparison photograph did not load. The mark can still be saved.';
    });

    const draw = () => {
      if (!size) return;
      context.reset();
      context.fillStyle = brand.color.foam;
      context.fillRect(0, 0, canvas.width, canvas.height);
      const y = 24 * size.scaleY;
      context.drawElementImage(own, 24 * size.scaleX, y);
      context.drawElementImage(foreign, (24 + own.offsetWidth + 16) * size.scaleX, y);
      context.drawElementImage(caption, 24 * size.scaleX, (24 + own.offsetHeight + 12) * size.scaleY);
    };
    const unlisten = listenPaint(canvas, () => {
      try {
        draw();
      } catch {
        requestPaint(canvas);
      }
    });
    const stop = observeCanvasSize(canvas, (next) => {
      size = next;
      requestPaint(canvas);
    });
    requestPaint(canvas);
    return () => {
      unlisten();
      stop();
      URL.revokeObjectURL(markUrl);
    };
  },
};
