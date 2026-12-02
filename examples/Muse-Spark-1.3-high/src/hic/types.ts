/**
 * Minimal local declarations for the WICG HTML-in-Canvas proposal.
 * Written from the spec shapes described in this repo's docs (CONCEPTS.md,
 * docs-llm, src/hic) — no code imported from the repo.
 */

export interface DrawOptions {
  preserveElementGeometry?: boolean;
}

export interface GeometryOptions {
  preserveHitTestOrder?: boolean;
  canvasClip?: { x?: number; y?: number; width?: number; height?: number };
  canvasTransform?: number[] | DOMMatrixInit;
}

export interface PaintEvent extends Event {
  readonly changedElements?: readonly Element[];
}

export interface SnapshotHandle {
  close(): void;
}

export interface CanvasHost extends HTMLCanvasElement {
  requestPaint?: () => void;
  captureElementImage?: (el: Element) => SnapshotHandle;
  updateElementGeometry?: (el: Element | SnapshotHandle, opts?: GeometryOptions) => void;
  clearElementGeometry?: (el: Element | SnapshotHandle) => void;
  getElementTransform?: (el: Element) => DOMMatrix;
  getElementImageDefaultSize?: (el: Element | SnapshotHandle) => { width: number; height: number };
  onpaint?: ((ev: PaintEvent) => void) | null;
}

export interface Drawable2D extends CanvasRenderingContext2D {
  drawElementImage?: (el: Element | SnapshotHandle, ...args: Array<number | DrawOptions>) => void;
}

export interface DrawableGL extends WebGLRenderingContext {
  texElementSubImage2D?: (
    target: number, level: number, x: number, y: number,
    el: Element | SnapshotHandle,
    config?: { sx?: number; sy?: number; swidth?: number; sheight?: number; width?: number; height?: number },
  ) => void;
}

export interface ElementTextureSource {
  source: Element | SnapshotHandle;
  sourceX?: number; sourceY?: number; sourceWidth?: number; sourceHeight?: number;
}

/** Minimal structural WebGPU shapes (no DOM lib dependency). */
export interface GpuTextureLike {
  destroy?: () => void;
}

export interface ElementTextureDest {
  texture: GpuTextureLike;
  size?: readonly [number, number] | readonly [number, number, number] | { width: number; height: number; depthOrArrayLayers?: number };
  origin?: readonly [number, number, number] | { x?: number; y?: number; z?: number };
  mipLevel?: number;
  aspect?: string;
  colorSpace?: string;
  premultipliedAlpha?: boolean;
}

export interface DrawableQueue {
  drawElementImageToTexture?: (src: ElementTextureSource, dst: ElementTextureDest) => void;
}

export function drawableCtx(canvas: HTMLCanvasElement): Drawable2D | null {
  const ctx = canvas.getContext('2d') as Drawable2D | null;
  return ctx && typeof ctx.drawElementImage === 'function' ? ctx : null;
}

export function markDrawable(canvas: HTMLCanvasElement): void {
  canvas.setAttribute('content', 'drawable');
}
