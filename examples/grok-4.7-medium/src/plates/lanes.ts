import { el } from '../hic/dom';
import { drawable2d } from '../hic/measure';
import { listenPaint, requestPaint } from '../hic/paint';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import { asDrawable } from '../hic/types';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

export const lanesPlate: Plate = {
  id: 'lanes',
  nav: 'Lanes',
  layout: 'split',
  tone: 'foam',
  mount(section, { brand, supported }) {
    const { stage, controls, meta } = slots(section);
    const buttons = brand.sailings.map((sailing) =>
      el(
        'button',
        { class: 'ql-lane', type: 'button' },
        `Hold berth ${sailing.berth}`,
        el('span', undefined, `${sailing.vessel} · ${sailing.departs}`),
      ),
    );
    const heading = el('p', { id: 'lane-heading', class: 'ql-lane-heading', drawable: '' }, 'Lane on the board');
    const strip = el('div', { id: 'lanes', class: 'ql-lanes', drawable: '' }, ...buttons);
    stage.append(heading, strip);
    const next = el('button', { class: 'ql-button', type: 'button' }, 'Show the next lane');
    const release = el('button', { class: 'ql-button ql-button-quiet', type: 'button' }, 'Release the lanes');
    controls.append(next, release);
    const readout = el('p', { class: 'ql-quiet' }, '');
    meta.append(readout);

    let index = 0;
    let released = false;
    const held = new Set<number>();

    const syncInert = () => {
      buttons.forEach((button, i) => {
        button.inert = released || i !== index;
        button.setAttribute('aria-pressed', held.has(i) ? 'true' : 'false');
        button.firstChild!.textContent = held.has(i) ? `Held berth ${brand.sailings[i]!.berth}` : `Hold berth ${brand.sailings[i]!.berth}`;
      });
    };
    buttons.forEach((button, i) => button.addEventListener('click', () => {
      if (held.has(i)) held.delete(i);
      else held.add(i);
      syncInert();
    }));
    syncInert();

    const describe = () => {
      const sailing = brand.sailings[index]!;
      if (released) readout.textContent = 'The lanes are off the board. Clicks pass through.';
      else readout.textContent = `Showing berth ${sailing.berth}, ${sailing.vessel}. The heading overlaps the button and does not take the click.`;
    };
    describe();

    const canvas = hostCanvas(stage, supported, 'ql-canvas-lanes');
    if (!canvas) {
      next.addEventListener('click', () => {
        index = (index + 1) % buttons.length;
        syncInert();
        buttons.forEach((button, i) => {
          button.hidden = i !== index;
        });
        describe();
      });
      release.addEventListener('click', () => {
        released = !released;
        release.textContent = released ? 'Put the lanes back' : 'Release the lanes';
        buttons.forEach((button) => {
          button.hidden = released;
        });
        syncInert();
        describe();
      });
      return () => {};
    }

    const context = drawable2d(canvas);
    const host = asDrawable(canvas);
    if (!context) return () => {};
    let size: CanvasSize | null = null;
    let headingStacked = false;

    const draw = () => {
      if (!size) return;
      context.reset();
      context.fillStyle = brand.color.foam;
      context.fillRect(0, 0, canvas.width, canvas.height);
      if (released) {
        host.clearElementGeometry?.(strip);
        host.clearElementGeometry?.(heading);
        const transform = host.getElementTransform?.(strip);
        readout.textContent = transform
          ? `Released. getElementTransform is identity (${transform.a.toFixed(0)}, ${transform.e.toFixed(0)}).`
          : 'Released.';
        return;
      }
      const lane = buttons[index]!;
      const sx = lane.offsetLeft;
      const sy = lane.offsetTop;
      const sw = lane.offsetWidth;
      const sh = lane.offsetHeight;
      const { scaleX, scaleY } = size;
      const cssX = (size.css.width - sw) / 2;
      const cssY = (size.css.height - sh) / 2 + 12;
      const hx = cssX;
      const hy = cssY - heading.offsetHeight + 8;
      context.drawElementImage(heading, hx * scaleX, hy * scaleY, { preserveElementGeometry: true });
      const headingMatrix = new DOMMatrix();
      headingMatrix.e = hx;
      headingMatrix.f = hy;
      host.updateElementGeometry?.(heading, {
        canvasTransform: headingMatrix,
        preserveHitTestOrder: headingStacked,
      });
      headingStacked = true;
      context.drawElementImage(strip, sx, sy, sw, sh, cssX * scaleX, cssY * scaleY, sw * scaleX, sh * scaleY, {
        preserveElementGeometry: true,
      });
      const matrix = new DOMMatrix();
      matrix.e = cssX - sx;
      matrix.f = cssY - sy;
      host.updateElementGeometry?.(strip, {
        canvasTransform: matrix,
        canvasClip: { x: sx, y: sy, width: sw, height: sh },
      });
      const live = host.getElementTransform?.(strip);
      if (live) readout.textContent = `Berth ${brand.sailings[index]!.berth}. Transform e ${live.e.toFixed(1)}, f ${live.f.toFixed(1)}. The heading stays under the button.`;
    };

    next.addEventListener('click', () => {
      index = (index + 1) % buttons.length;
      syncInert();
      requestPaint(canvas);
    });
    release.addEventListener('click', () => {
      released = !released;
      release.textContent = released ? 'Put the lanes back' : 'Release the lanes';
      headingStacked = false;
      syncInert();
      requestPaint(canvas);
    });

    const unlisten = listenPaint(canvas, () => {
      try {
        draw();
      } catch {
        requestPaint(canvas);
      }
    });
    const stopSize = observeCanvasSize(canvas, (nextSize) => {
      size = nextSize;
      requestPaint(canvas);
    });
    requestPaint(canvas);
    return () => {
      unlisten();
      stopSize();
    };
  },
};
