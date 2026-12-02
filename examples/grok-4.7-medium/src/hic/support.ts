import { asDrawable } from './types';

/** Chrome docs feature detect: reflection of content="drawable". */
export function supportsHtmlInCanvas(): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('content', 'drawable');
  return asDrawable(canvas).content === 'drawable';
}

export function plainRequested(): boolean {
  if (typeof location === 'undefined') return false;
  return new URLSearchParams(location.search).has('plain');
}

/** content="drawable" plus the legacy layoutsubtree attribute the early demos set beside it. */
export function markDrawableHost(canvas: HTMLCanvasElement): void {
  canvas.setAttribute('content', 'drawable');
  canvas.setAttribute('layoutsubtree', '');
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
