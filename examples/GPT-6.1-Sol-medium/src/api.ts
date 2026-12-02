export interface ElementImage { close(): void }
export interface UpdateElementGeometryOptions {
  canvasTransform?: DOMMatrixInit;
  canvasClip?: DOMRectInit;
  preserveHitTestOrder?: boolean;
}
export interface DrawElementImageOptions { preserveElementGeometry?: boolean }
export interface CanvasPaintEvent extends Event { readonly changedElements: readonly Element[] }
export interface ElementGeometryUpdateEvent extends Event { readonly elements: readonly Element[] }
export interface ElementImageDefaultSize { width: number; height: number }
export interface HicCanvas extends HTMLCanvasElement {
  content: string;
  requestPaint(): void;
  captureElementImage(element: Element): ElementImage;
  getElementImageDefaultSize(element: Element | ElementImage): ElementImageDefaultSize;
  updateElementGeometry(element: Element | ElementImage, options?: UpdateElementGeometryOptions): void;
  getElementTransform(element: Element): DOMMatrix;
  clearElementGeometry(element: Element | ElementImage): void;
  onpaint: ((event: CanvasPaintEvent) => void) | null;
  onelementgeometryupdate: ((event: ElementGeometryUpdateEvent) => void) | null;
}
export interface Hic2D extends CanvasRenderingContext2D {
  drawElementImage(element: Element | ElementImage, dx: number, dy: number, options?: DrawElementImageOptions): void;
  drawElementImage(element: Element | ElementImage, dx: number, dy: number, dw: number, dh: number, options?: DrawElementImageOptions): void;
  drawElementImage(element: Element | ElementImage, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, options?: DrawElementImageOptions): void;
  drawElementImage(element: Element | ElementImage, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number, options?: DrawElementImageOptions): void;
}
export interface WebGLCopyElementImageConfig {
  sx?: number; sy?: number; swidth?: number; sheight?: number; width?: number; height?: number;
}
export interface HicGL extends WebGL2RenderingContext {
  texElementSubImage2D(target: GLenum, level: GLint, xoffset: GLint, yoffset: GLint, source: Element | ElementImage, config?: WebGLCopyElementImageConfig): void;
}
export interface GPUDrawElementImageSource {
  source: Element | ElementImage;
  sourceX?: number; sourceY?: number; sourceWidth?: number; sourceHeight?: number;
}
export interface GPUDrawElementImageDestination {
  texture: GPUTexture;
  size?: GPUExtent3D;
  origin?: GPUOrigin3D;
  mipLevel?: number;
  aspect?: GPUTextureAspect;
  colorSpace?: PredefinedColorSpace;
  premultipliedAlpha?: boolean;
}
export interface HicQueue extends GPUQueue {
  drawElementImageToTexture(source: GPUDrawElementImageSource, destination: GPUDrawElementImageDestination): void;
}
export interface HicOffscreen extends OffscreenCanvas {
  getElementImageDefaultSize(image: ElementImage): ElementImageDefaultSize;
  updateElementGeometry(image: ElementImage, options?: UpdateElementGeometryOptions): void;
  clearElementGeometry(image: ElementImage): void;
}
export interface HicOffscreen2D extends OffscreenCanvasRenderingContext2D {
  drawElementImage(image: ElementImage, dx: number, dy: number, dw: number, dh: number, options?: DrawElementImageOptions): void;
}
export function supportsHic(): boolean {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('content', 'drawable');
  return 'content' in canvas && canvas.content === 'drawable' &&
    'requestPaint' in canvas && 'updateElementGeometry' in canvas &&
    'drawElementImage' in CanvasRenderingContext2D.prototype;
}
export function hicCanvas(canvas: HTMLCanvasElement): HicCanvas {
  if (!supportsHic()) throw new Error('HTML-in-Canvas is unavailable.');
  return canvas as HicCanvas;
}
