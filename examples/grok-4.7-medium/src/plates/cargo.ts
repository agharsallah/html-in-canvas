import { el } from '../hic/dom';
import { drawable2d } from '../hic/measure';
import { listenPaint, requestPaint } from '../hic/paint';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

export const cargoPlate: Plate = {
  id: 'cargo',
  nav: 'Cargo',
  layout: 'stack',
  tone: 'mist',
  mount(section, { brand, supported }) {
    const { stage, meta } = slots(section);
    const buttons = brand.cargo.map((item) =>
      el('button', { class: `ql-cargo-label tone-${item.tone}`, type: 'button', drawable: '' }, item.label),
    );
    const figure = el('div', { class: 'ql-cargo-labels' }, ...buttons);
    stage.append(figure);
    const live = el('p', { class: 'ql-quiet', role: 'status' }, 'Choose a label to read its share.');
    meta.append(live);

    const announce = (index: number) => {
      const item = brand.cargo[index]!;
      live.textContent = `${item.label}, ${Math.round(item.share * 100)} percent of the board.`;
    };
    buttons.forEach((button, index) => {
      button.addEventListener('focus', () => announce(index));
      button.addEventListener('click', () => announce(index));
    });

    const canvas = hostCanvas(stage, supported, 'ql-canvas-cargo');
    if (!canvas) return () => {};
    const context = drawable2d(canvas);
    if (!context) return () => {};
    let size: CanvasSize | null = null;

    const draw = () => {
      if (!size) return;
      const box = size;
      const { scaleX, scaleY } = box;
      context.reset();
      context.fillStyle = brand.color.mist;
      context.fillRect(0, 0, canvas.width, canvas.height);
      const narrow = box.css.width < 640;
      const cx = box.css.width * (narrow ? 0.48 : 0.36) * scaleX;
      const cy = box.css.height * 0.52 * scaleY;
      const radius = Math.min(box.css.width, box.css.height) * 0.28 * Math.min(scaleX, scaleY);
      let angle = -Math.PI / 2;
      brand.cargo.forEach((item, index) => {
        const sweep = item.share * Math.PI * 2;
        const mid = angle + sweep / 2;
        context.beginPath();
        context.moveTo(cx, cy);
        context.arc(cx, cy, radius, angle, angle + sweep);
        context.closePath();
        context.fillStyle = brand.color[item.tone];
        context.fill();
        context.drawFocusIfNeeded(buttons[index]!);
        const label = buttons[index]!;
        const reach = radius / scaleX + (narrow ? 6 : 26);
        const lx = Math.min(box.css.width - label.offsetWidth - 8, Math.max(8, cx / scaleX + Math.cos(mid) * reach - label.offsetWidth / 2));
        const ly = Math.min(box.css.height - label.offsetHeight - 8, Math.max(8, cy / scaleY + Math.sin(mid) * (reach * 0.72) - label.offsetHeight / 2));
        context.drawElementImage(label, lx * scaleX, ly * scaleY);
        angle += sweep;
      });
    };

    const unlisten = listenPaint(canvas, () => {
      try {
        draw();
      } catch {
        requestPaint(canvas);
      }
    });
    const stopSize = observeCanvasSize(canvas, (next) => {
      size = next;
      requestPaint(canvas);
    });
    buttons.forEach((button) => button.addEventListener('focus', () => requestPaint(canvas)));
    requestPaint(canvas);
    return () => {
      unlisten();
      stopSize();
    };
  },
};
