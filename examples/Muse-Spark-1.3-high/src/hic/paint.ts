import type { CanvasHost, PaintEvent } from './types';

/** Attach a `paint`-event handler; returns a detach function. */
export function onPaint(canvas: CanvasHost, fn: (changed: readonly Element[], ev: PaintEvent) => void): () => void {
  const listener = (ev: Event) => fn((ev as PaintEvent).changedElements ?? [], ev as PaintEvent);
  canvas.addEventListener('paint', listener);
  return () => canvas.removeEventListener('paint', listener);
}

/** Ask the browser to re-snapshot and re-fire `paint` (drives animation). */
export function kick(host: CanvasHost): void {
  try { host.requestPaint?.(); } catch { /* unsupported */ }
}
