import { asDrawable, type CanvasPaintEvent, type DrawableCanvas } from './types';

export function listenPaint(canvas: HTMLCanvasElement, handler: (changed: readonly Element[]) => void): () => void {
  const listener = (event: Event) => {
    const paint = event as CanvasPaintEvent;
    handler(paint.changedElements ?? []);
  };
  canvas.addEventListener('paint', listener);
  return () => canvas.removeEventListener('paint', listener);
}

export function requestPaint(canvas: HTMLCanvasElement): void {
  const host = asDrawable(canvas);
  if (typeof host.requestPaint === 'function') host.requestPaint();
}

/**
 * Re-arm requestPaint while `shouldRun` is true.
 * The gap is enforced on requestPaint itself: every request forces a rendering update.
 * DOM changes still fire paint on their own.
 */
export function createPaintLoop(canvas: DrawableCanvas, minMs: number, shouldRun: () => boolean): { afterFrame: () => void; stop: () => void } {
  let timer = 0;
  let last = 0;
  return {
    afterFrame() {
      if (!shouldRun() || timer) return;
      const wait = Math.max(0, minMs - (performance.now() - last));
      timer = window.setTimeout(() => {
        timer = 0;
        last = performance.now();
        if (shouldRun()) canvas.requestPaint();
      }, wait);
    },
    stop() {
      window.clearTimeout(timer);
      timer = 0;
    },
  };
}

export function elementChanged(changed: readonly Element[], root: Element): boolean {
  return changed.some((el) => el === root || root.contains(el));
}
