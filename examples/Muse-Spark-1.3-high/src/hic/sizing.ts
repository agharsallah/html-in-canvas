/** DPR-crisp canvas sizing: grid px track device px via ResizeObserver. */
export interface SizeInfo { cssW: number; cssH: number; dpr: number }

export function fitCanvas(canvas: HTMLCanvasElement, maxDpr = 2): () => void {
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const host = canvas as unknown as { requestPaint?: () => void };
    if (typeof host.requestPaint === 'function') { try { host.requestPaint(); } catch { /* noop */ } }
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();
  return () => ro.disconnect();
}

export function canvasToCssScale(canvas: HTMLCanvasElement): number {
  const r = canvas.getBoundingClientRect();
  return r.width > 0 ? canvas.width / r.width : 1;
}
