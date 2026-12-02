import { sailingHeadline } from '../brand';
import { el } from '../hic/dom';
import { listenPaint, requestPaint } from '../hic/paint';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import { asDrawable, type ElementGeometryUpdateEvent, type ElementImage } from '../hic/types';
import { drawable2d } from '../hic/measure';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

export const orderPlate: Plate = {
  id: 'order',
  nav: 'Confirm',
  layout: 'split',
  tone: 'foam',
  mount(section, { brand, session, supported }) {
    const { stage, meta } = slots(section);
    const title = el('p', { class: 'ql-order-title' }, '');
    const who = el('p', { class: 'ql-order-who' }, '');
    const confirm = el('button', { class: 'ql-button', type: 'submit' }, 'Confirm sailing');
    const form = el('form', { id: 'order-form', class: 'ql-order', drawable: '' }, title, who, confirm);
    stage.append(form);
    const readout = el('p', { class: 'ql-quiet', role: 'status' }, '');
    meta.append(readout);

    const render = () => {
      const sailing = brand.sailings[session.sailingIndex % brand.sailings.length]!;
      title.textContent = sailingHeadline(sailing);
      const name = session.passenger.trim();
      who.textContent = name ? `Passenger ${name}.` : 'Add a passenger on the ticket first.';
      confirm.disabled = name.length === 0 || confirm.dataset.done === 'yes';
    };
    render();
    const unsub = session.subscribe(render);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (confirm.disabled) return;
      confirm.dataset.done = 'yes';
      confirm.textContent = 'Sailing confirmed';
      confirm.disabled = true;
      readout.textContent = 'Sailing confirmed.';
    });

    const canvas = hostCanvas(stage, supported, 'ql-canvas-order');
    if (!canvas) return () => unsub();

    const host = asDrawable(canvas);
    let size: CanvasSize | null = null;
    const stopSize = observeCanvasSize(canvas, (next) => {
      size = next;
      requestPaint(canvas);
    }, false);

    const onGeometry = (event: Event) => {
      const update = event as ElementGeometryUpdateEvent;
      const listed = update.elements?.map((element) => element.id || element.tagName.toLowerCase()).join(', ');
      const transform = host.getElementTransform?.(form);
      const rect = form.getBoundingClientRect();
      const box = canvas.getBoundingClientRect();
      readout.textContent = transform
        ? `elementgeometryupdate (${listed || 'no elements'}). Transform e ${transform.e.toFixed(1)}. The slip’s box is ${Math.round(rect.left - box.left)} px into the canvas.`
        : 'elementgeometryupdate fired.';
    };
    canvas.addEventListener('elementgeometryupdate', onGeometry);

    const canCapture = typeof host.captureElementImage === 'function' && typeof canvas.transferControlToOffscreen === 'function';
    if (!canCapture) {
      const context = drawable2d(canvas);
      const unlisten = listenPaint(canvas, () => {
        if (!context || !size) return;
        context.reset();
        context.fillStyle = brand.color.foam;
        context.fillRect(0, 0, canvas.width, canvas.height);
        const cssX = 32;
        const cssY = Math.max(24, (size.css.height - form.offsetHeight) / 2);
        context.drawElementImage(form, cssX * size.scaleX, cssY * size.scaleY);
      });
      requestPaint(canvas);
      readout.textContent = 'captureElementImage is missing, so this slip stays on the main thread.';
      return () => {
        unsub();
        unlisten();
        stopSize();
        canvas.removeEventListener('elementgeometryupdate', onGeometry);
      };
    }

    const offscreen = canvas.transferControlToOffscreen();
    const worker = new Worker(new URL('../order.worker.ts', import.meta.url), { type: 'module' });
    worker.postMessage({ type: 'init', canvas: offscreen, paper: brand.color.foam }, [offscreen]);
    worker.addEventListener('message', (event: MessageEvent<{ type: string; message?: string }>) => {
      if (event.data.type === 'error') readout.textContent = event.data.message ?? 'The worker could not draw the slip.';
    });

    const unlisten = listenPaint(canvas, () => {
      if (!size || size.device.width < 2) return;
      let image: ElementImage;
      try {
        image = host.captureElementImage!(form);
      } catch (error) {
        readout.textContent = error instanceof Error ? error.message : 'No snapshot yet.';
        return;
      }
      const cssX = 32;
      const cssY = Math.max(24, (size.css.height - form.offsetHeight) / 2);
      worker.postMessage(
        {
          type: 'paint',
          image,
          cssX,
          cssY,
          gridWidth: size.device.width,
          gridHeight: size.device.height,
          cssWidth: size.css.width,
          cssHeight: size.css.height,
        },
        [image as unknown as Transferable],
      );
    });
    requestPaint(canvas);

    return () => {
      unsub();
      unlisten();
      stopSize();
      canvas.removeEventListener('elementgeometryupdate', onGeometry);
      worker.terminate();
    };
  },
};
