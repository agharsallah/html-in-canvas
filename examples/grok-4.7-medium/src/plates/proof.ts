import { el } from '../hic/dom';
import { elementGridSize, drawable2d } from '../hic/measure';
import { listenPaint, requestPaint } from '../hic/paint';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

function sample(text: string): HTMLElement {
  return el('p', { class: 'ql-proof-line', drawable: '' }, text);
}

export const proofPlate: Plate = {
  id: 'proof',
  nav: 'Sharpness',
  layout: 'stack',
  tone: 'mist',
  mount(section, { brand, supported }) {
    const { stage, meta } = slots(section);
    const sentence = `${brand.harbour} keeps the grid on the device pixel.`;
    const coarseWrap = el('div', { class: 'ql-proof-col' }, el('p', { class: 'ql-ticket-kicker' }, 'Default grid'), el('div', { class: 'ql-proof-slot', 'data-slot': 'coarse' }));
    const crispWrap = el('div', { class: 'ql-proof-col' }, el('p', { class: 'ql-ticket-kicker' }, 'Device pixels'), el('div', { class: 'ql-proof-slot', 'data-slot': 'crisp' }));
    stage.append(el('div', { class: 'ql-proof' }, coarseWrap, crispWrap));
    const readout = el('p', { class: 'ql-quiet' }, '');
    meta.append(readout);

    const coarseSlot = coarseWrap.querySelector('[data-slot="coarse"]') as HTMLElement;
    const crispSlot = crispWrap.querySelector('[data-slot="crisp"]') as HTMLElement;
    const coarseLine = sample(sentence);
    const crispLine = sample(sentence);
    coarseSlot.append(coarseLine);
    crispSlot.append(crispLine);

    if (!supported) {
      readout.textContent = 'Both samples are HTML until the canvas can draw them.';
      return () => {};
    }

    const coarse = hostCanvas(coarseSlot, true, 'ql-canvas-proof ql-canvas-coarse');
    const crisp = hostCanvas(crispSlot, true, 'ql-canvas-proof');
    if (!coarse || !crisp) return () => {};
    coarse.width = 300;
    coarse.height = 150;
    const coarseCtx = drawable2d(coarse);
    const crispCtx = drawable2d(crisp);
    if (!coarseCtx || !crispCtx) return () => {};

    let crispSize: CanvasSize | null = null;
    const drawCoarse = () => {
      coarseCtx.reset();
      coarseCtx.fillStyle = brand.color.foam;
      coarseCtx.fillRect(0, 0, coarse.width, coarse.height);
      const scaleX = coarse.clientWidth > 0 ? coarse.width / coarse.clientWidth : 1;
      const scaleY = coarse.clientHeight > 0 ? coarse.height / coarse.clientHeight : 1;
      coarseCtx.drawElementImage(coarseLine, 8 * scaleX, 18 * scaleY);
    };
    const drawCrisp = () => {
      if (!crispSize) return;
      crispCtx.reset();
      crispCtx.fillStyle = brand.color.foam;
      crispCtx.fillRect(0, 0, crisp.width, crisp.height);
      crispCtx.drawElementImage(crispLine, 12 * crispSize.scaleX, 28 * crispSize.scaleY);
      const coarseSize = elementGridSize(coarse, coarseLine, coarse.width / Math.max(1, coarse.clientWidth), 1);
      const crispDefault = elementGridSize(crisp, crispLine, crispSize.scaleX, crispSize.scaleY);
      readout.textContent = `Coarse grid ${coarse.width}×${coarse.height}, default size ${coarseSize.width.toFixed(1)}×${coarseSize.height.toFixed(1)}. Crisp grid ${crisp.width}×${crisp.height}, scale ${crispSize.scaleX.toFixed(2)}, default size ${crispDefault.width.toFixed(1)}×${crispDefault.height.toFixed(1)}.`;
    };

    const unlistenCoarse = listenPaint(coarse, () => {
      try {
        drawCoarse();
      } catch {
        requestPaint(coarse);
      }
    });
    const unlistenCrisp = listenPaint(crisp, () => {
      try {
        drawCrisp();
      } catch {
        requestPaint(crisp);
      }
    });
    const stop = observeCanvasSize(crisp, (next) => {
      crispSize = next;
      requestPaint(crisp);
      requestPaint(coarse);
    });
    requestPaint(coarse);
    requestPaint(crisp);
    return () => {
      unlistenCoarse();
      unlistenCrisp();
      stop();
    };
  },
};
