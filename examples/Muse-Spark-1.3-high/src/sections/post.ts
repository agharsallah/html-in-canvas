import type { CanvasHost } from '../hic/types';

/**
 * 05 The post room — workers.
 * Uses: captureElementImage (same-canvas snapshots) → ElementImage
 * (Transferable, close()), OffscreenCanvas worker drawing on the adopted
 * display canvas, transferControlToOffscreen, batched updateElementGeometry
 * on live canvases, elementgeometryupdate listener.
 */
export function initPost(): void {
  const canvas = document.getElementById('postCanvas') as CanvasHost | null;
  const readout = document.getElementById('postReadout');
  const geoLog = document.getElementById('geoLog');
  if (!canvas || !readout) return;
  canvas.setAttribute('content', 'drawable');

  // The stamp is drawable content OF this canvas: snapshots must be captured
  // from the canvas they are drawn into ("different canvas" throws).
  const stamp = document.createElement('div');
  stamp.setAttribute('drawable', '');
  stamp.className = 'stamp';
  stamp.innerHTML = `<strong>POST STAMP · SOLSTICE 07</strong><br><small>first-day cover — composed off-thread</small>`;
  canvas.appendChild(stamp);

  const hero = document.getElementById('heroCanvas') as CanvasHost | null;
  hero?.addEventListener('elementgeometryupdate' as string, (ev: Event) => {
    const els = (ev as unknown as { elements?: readonly Element[] }).elements ?? [];
    if (geoLog) geoLog.textContent = `elementgeometryupdate: ${els.length} element(s) applied (batched)`;
  });

  const worker = new Worker(new URL('../worker/post-worker.ts', import.meta.url), { type: 'module' });
  let id = 0;
  let displayAdopted = false;

  // Hand the displayed canvas to the worker (one-way transfer).
  try {
    const off = (canvas as HTMLCanvasElement).transferControlToOffscreen();
    worker.postMessage({ canvas: off }, [off]);
  } catch {
    readout.textContent = 'Worker idle (control transfer unsupported — bitmap fallback).';
  }

  worker.onmessage = (ev: MessageEvent) => {
    const d = ev.data as { id: number; bitmap?: ImageBitmap; error?: string; geoEvent?: string; drawNote?: string };
    if (d.error) { readout.textContent = `Worker: ${d.error}`; return; }
    if (d.id === -1 && d.geoEvent && geoLog && !displayAdopted) {
      displayAdopted = true;
      geoLog.textContent = `elementgeometryupdate: worker owns the display canvas`;
    }
    if (typeof d.geoEvent === 'string' && d.id === -2 && geoLog) {
      geoLog.textContent = `elementgeometryupdate: ${d.geoEvent}`;
    }
    if (typeof d.drawNote === 'string' && d.id > 0) {
      readout.textContent = d.drawNote === 'true'
        ? `Worker frame ${d.id}: ElementImage transferred, drawn on the adopted canvas.`
        : `Worker frame ${d.id}: draw reported “${d.drawNote}”.`;
    }
    if (d.bitmap) {
      // Fallback path only (control never transferred): paint the bitmap here.
      const ctx = (canvas as HTMLCanvasElement).getContext('2d');
      ctx?.drawImage(d.bitmap, 0, 0, canvas.width, canvas.height);
      d.bitmap.close();
      if (d.drawNote !== 'true' && d.id > 0) {
        readout.textContent = `Worker frame ${d.id}: fallback bitmap composed (“${d.drawNote ?? 'unknown'}”).`;
      }
    }
  };

  document.getElementById('postBtn')?.addEventListener('click', () => {
    id += 1;
    const myId = id;
    try {
      const cap = canvas.captureElementImage;
      if (typeof cap !== 'function') {
        worker.postMessage({ id: myId, label: 'solstice (no capture here)' });
        readout.textContent = `Frame ${myId}: captureElementImage missing — worker composes without a snapshot.`;
        return;
      }
      const snap = canvas.captureElementImage!(stamp);
      worker.postMessage({ id: myId, image: snap, label: 'solstice' }, [snap as unknown as Transferable]);
      // Transfer neuters the sender's handle; no close() needed afterwards.
      readout.textContent = `Frame ${myId}: snapshot captured + transferred to worker…`;
    } catch (err) {
      worker.postMessage({ id: myId, label: 'solstice' });
      readout.textContent = `Capture failed (${String(err).slice(0, 60)}) — worker fallback used.`;
    }
  });

  document.getElementById('geoBtn')?.addEventListener('click', () => {
    // Nearest-ancestor rule: geometry registers on the closest drawable
    // host, so batch only this canvas's direct (non-canvas) drawables.
    try {
      const els = canvas.querySelectorAll(':scope > [drawable]:not(canvas)');
      let n = 0;
      els.forEach((el, i) => {
        if (typeof canvas.updateElementGeometry === 'function') {
          canvas.updateElementGeometry(el, { canvasTransform: new DOMMatrix([1, 0, 0, 1, i * 2, i * 2]) });
          n += 1;
        }
      });
      readout.textContent = `Batched ${n} geometry updates on the post canvas.`;
      try { canvas.requestPaint?.(); } catch { /* noop */ }
    } catch (err) {
      readout.textContent = `Geometry batch failed: ${String(err).slice(0, 140)}`;
    }
  });
}
