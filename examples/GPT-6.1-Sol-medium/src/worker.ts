import { type HicOffscreen, type ElementGeometryUpdateEvent } from './api';
import { state } from './content';
import { nativeAvailable, Surface, type Renderer } from './runtime';
import type { ToWorker, FromWorker } from './worker-messages';

export let exportWorker: (() => Promise<Blob>) | undefined;
export async function initWorker(surface: Surface): Promise<void> {
  if (!nativeAvailable || !('captureElementImage' in surface.canvas) || !('transferControlToOffscreen' in surface.canvas)) return;
  const worker = new Worker(new URL('./postcard.worker.ts', import.meta.url), { type: 'module' });
  const ready = await new Promise<boolean>((resolve, reject) => {
    const timeout = window.setTimeout(() => { worker.terminate(); reject(new Error('Worker API probe timed out.')) }, 4000);
    worker.onerror = event => { clearTimeout(timeout); worker.terminate(); reject(new Error(event.message)) };
    worker.onmessage = (event: MessageEvent<FromWorker>) => {
      if (event.data.type === 'ready') { clearTimeout(timeout); resolve(event.data.supported) }
    };
  });
  if (!ready) { worker.terminate(); surface.stats.mode = 'HTML edition — worker API unavailable'; return }
  const card = surface.roots[0]!;
  const badge = card.querySelector<HTMLElement>('.postage')!;
  badge.toggleAttribute('drawable', true);
  badge.inert = true;
  let busy = false, pending = false, disposed = false, sequence = 0, exportSequence = Infinity;
  let exportPending: { resolve: (blob: Blob) => void; reject: (error: Error) => void; timeout: number } | undefined;
  const send = (message: ToWorker, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
  const offscreen = surface.canvas.transferControlToOffscreen() as HicOffscreen;
  send({ type: 'init', canvas: offscreen }, [offscreen]);
  worker.onerror = event => surface.fail(`Worker error: ${event.message}`);
  worker.onmessage = (event: MessageEvent<FromWorker>) => {
    const message = event.data;
    if (message.type === 'drawn') {
      busy = false;
      if (exportPending && sequence >= exportSequence) {
        exportSequence = Infinity;
        send({ type: 'export' });
      }
      if (pending) { pending = false; surface.request(true, !!exportPending) }
    } else if (message.type === 'error') {
      exportPending?.reject(new Error(message.message));
      if (exportPending) clearTimeout(exportPending.timeout);
      exportPending = undefined;
      surface.fail(`Worker: ${message.message}`);
    } else if (message.type === 'exported') {
      exportPending?.resolve(message.blob);
      if (exportPending) clearTimeout(exportPending.timeout);
      exportPending = undefined;
    } else if (message.type === 'disposed') {
      worker.terminate();
    }
  };
  const geometry = (update: ElementGeometryUpdateEvent) => {
    if (update.elements.includes(card)) surface.stats.geometry++;
  };
  surface.canvas.onelementgeometryupdate = geometry;
  exportWorker = () => new Promise<Blob>((resolve, reject) => {
    if (exportPending) { reject(new Error('An export is already running.')); return }
    exportPending = { resolve, reject, timeout: window.setTimeout(() => {
      exportPending = undefined; reject(new Error('Postcard export timed out.'));
    }, 5000) };
    exportSequence = sequence + 1;
    surface.request(true, true);
  });
  const renderer: Renderer = {
    draw(event, force) {
      if (!force && !event.changedElements.some(el => el === card || el === badge)) return;
      if (busy) { pending = true; return }
      const image = surface.canvas.captureElementImage(card);
      let badgeImage;
      try { badgeImage = surface.canvas.captureElementImage(badge) }
      catch (error) { image.close(); throw error }
      busy = true;
      sequence++;
      send({
        type: 'draw', image, badge: badgeImage, size: surface.size,
        elementWidth: card.offsetWidth, elementHeight: card.offsetHeight, showBadge: state.saved,
      }, [image as Transferable, badgeImage as Transferable]);
      surface.stats.uploads += 2;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      exportWorker = undefined;
      exportPending?.reject(new Error('The canvas edition was closed.'));
      if (exportPending) clearTimeout(exportPending.timeout);
      surface.canvas.onelementgeometryupdate = null;
      send({ type: 'dispose' });
      window.setTimeout(() => worker.terminate(), 1000);
      badge.removeAttribute('drawable');
    },
  };
  surface.activate(renderer, true);
}
