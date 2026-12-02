import type { CanvasHost } from './types';

/** Feature detection. Chrome 157+ ships the API; everything else degrades. */
export function probe(canvas: HTMLCanvasElement): {
  host: CanvasHost; twoD: boolean; gl: boolean; gpu: boolean; workerSnaps: boolean;
} {
  const host = canvas as CanvasHost;
  const twoD = (() => {
    try {
      const c = canvas.getContext('2d') as unknown as Record<string, unknown>;
      return !!c && typeof c['drawElementImage'] === 'function';
    } catch { return false; }
  })();
  const gl = (() => {
    try {
      const g = canvas.getContext('webgl2') as unknown as Record<string, unknown> | null;
      return !!g && typeof g?.['texElementSubImage2D'] === 'function';
    } catch { return false; }
  })();
  const gpu = typeof (navigator as Navigator & { gpu?: unknown }).gpu !== 'undefined';
  return { host, twoD, gl, gpu, workerSnaps: typeof host.captureElementImage === 'function' };
}

export function apiLevel(): 'full' | 'partial' | 'none' {
  const c = document.createElement('canvas');
  c.setAttribute('content', 'drawable');
  const has2d = (() => {
    try {
      const x = c.getContext('2d') as unknown as Record<string, unknown>;
      return !!x && typeof x['drawElementImage'] === 'function';
    } catch { return false; }
  })();
  if (has2d) return 'full';
  return 'none';
}
