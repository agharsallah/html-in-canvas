/// <reference lib="webworker" />
import type { HicOffscreen, HicOffscreen2D, ElementImage } from './api';
import type { ToWorker, FromWorker } from './worker-messages';

const scope = self as DedicatedWorkerGlobalScope;
let canvas: HicOffscreen | undefined, ctx: HicOffscreen2D | undefined;
let current: ElementImage | undefined, badge: ElementImage | undefined;
function send(message: FromWorker): void { scope.postMessage(message) }
function closeImages(): void { current?.close(); badge?.close(); current = undefined; badge = undefined }

const probe = new OffscreenCanvas(1, 1);
const probeContext = probe.getContext('2d');
send({ type: 'ready', supported: !!probeContext && 'drawElementImage' in probeContext && 'updateElementGeometry' in probe && 'getElementImageDefaultSize' in probe });

scope.onmessage = async (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  try {
    if (message.type === 'init') {
      canvas = message.canvas;
      const context = canvas.getContext('2d');
      if (!context || !('drawElementImage' in context)) throw new Error('Worker drawElementImage unavailable.');
      ctx = context as HicOffscreen2D;
    } else if (message.type === 'draw') {
      closeImages();
      current = message.image; badge = message.badge;
      if (!canvas || !ctx) throw new Error('Worker canvas was not initialized.');
      const { size, elementWidth: ew, elementHeight: eh } = message;
      if (canvas.width !== size.width) canvas.width = size.width;
      if (canvas.height !== size.height) canvas.height = size.height;
      const natural = canvas.getElementImageDefaultSize(current);
      if (natural.width <= 0 || natural.height <= 0) throw new Error('Worker received an empty snapshot.');
      const scale = Math.min(1, (size.cssWidth - 54) / ew, (size.cssHeight - 74) / eh);
      const x = (size.cssWidth - ew * scale) / 2, y = (size.cssHeight - eh * scale) / 2;
      ctx.reset();
      ctx.fillStyle = '#e9ece0'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate((x + ew * scale / 2) * size.scaleX, (y + eh * scale / 2) * size.scaleY);
      ctx.rotate(.035);
      ctx.translate(-ew * scale * size.scaleX / 2, -eh * scale * size.scaleY / 2);
      ctx.shadowColor = '#233c2e22'; ctx.shadowBlur = 20 * size.scaleX; ctx.shadowOffsetY = 12 * size.scaleY;
      ctx.drawElementImage(current, 0, 0, ew * scale * size.scaleX, eh * scale * size.scaleY);
      ctx.shadowColor = 'transparent';
      const transform = ctx.getTransform();
      const matrix = new DOMMatrix([transform.a / size.scaleX, transform.b / size.scaleY, transform.c / size.scaleX, transform.d / size.scaleY, transform.e / size.scaleX, transform.f / size.scaleY]).scale(scale);
      if (message.showBadge) {
        ctx.drawElementImage(badge, (ew - 75) * scale * size.scaleX, (eh - 84) * scale * size.scaleY, 52 * scale * size.scaleX, 61 * scale * size.scaleY);
      } else {
        canvas.clearElementGeometry(badge);
      }
      canvas.updateElementGeometry(current, { canvasTransform: matrix, preserveHitTestOrder: true });
      ctx.restore();
      send({ type: 'drawn' });
    } else if (message.type === 'export') {
      if (!canvas || !current) throw new Error('Wait for the postcard to finish painting.');
      send({ type: 'exported', blob: await canvas.convertToBlob({ type: 'image/png' }) });
    } else {
      closeImages();
      send({ type: 'disposed' });
      scope.close();
    }
  } catch (error) {
    closeImages();
    send({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
