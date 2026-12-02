/** Local typings for the WICG HTML-in-Canvas API. Nothing here is guaranteed at runtime. */

export interface UpdateElementGeometryOptions {
  preserveHitTestOrder?: boolean;
  canvasClip?: DOMRectInit;
  canvasTransform?: DOMMatrixInit;
}

export interface DrawElementImageOptions {
  preserveElementGeometry?: boolean;
}

export interface CanvasPaintEvent extends Event {
  readonly changedElements?: readonly Element[];
}

export interface ElementGeometryUpdateEvent extends Event {
  readonly elements?: readonly Element[];
}

export interface ElementImage {
  close(): void;
}

export interface ElementImageDefaultSize {
  width: number;
  height: number;
}

export interface WebGLCopyElementImageConfig {
  sx?: number;
  sy?: number;
  swidth?: number;
  sheight?: number;
  width?: number;
  height?: number;
}

export interface GPUDrawElementImageSourceInit {
  source: Element | ElementImage;
  sourceX?: number;
  sourceY?: number;
  sourceWidth?: number;
  sourceHeight?: number;
}

export interface GPUDrawElementImageDestinationInit {
  texture: GPUTexture;
  size?: GPUExtent3DStrict;
  origin?: GPUOrigin3D;
  mipLevel?: number;
  aspect?: GPUTextureAspect;
  colorSpace?: PredefinedColorSpace;
  premultipliedAlpha?: boolean;
}

export interface DrawableCanvas extends HTMLCanvasElement {
  content?: string;
  requestPaint(): void;
  captureElementImage?(element: Element): ElementImage;
  updateElementGeometry?(element: Element | ElementImage, options?: UpdateElementGeometryOptions): void;
  clearElementGeometry?(element: Element | ElementImage): void;
  getElementTransform?(element: Element): DOMMatrix;
  getElementImageDefaultSize?(element: Element | ElementImage): ElementImageDefaultSize;
}

export interface Drawable2D extends CanvasRenderingContext2D {
  drawElementImage(element: Element | ElementImage, ...args: Array<number | DrawElementImageOptions>): void;
}

export interface DrawableGL extends WebGL2RenderingContext {
  texElementSubImage2D?(
    target: GLenum,
    level: GLint,
    xoffset: GLint,
    yoffset: GLint,
    element: Element | ElementImage,
    config?: WebGLCopyElementImageConfig,
  ): void;
  texElementImage2D?(...args: unknown[]): void;
}

export interface DrawableGPUQueue extends GPUQueue {
  drawElementImageToTexture?(source: GPUDrawElementImageSourceInit, destination: GPUDrawElementImageDestinationInit): void;
  copyElementImageToTexture?(...args: unknown[]): void;
}

export function asDrawable(canvas: HTMLCanvasElement): DrawableCanvas {
  return canvas as DrawableCanvas;
}
