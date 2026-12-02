import type { ElementImage } from './hic/types';

interface OffscreenHost extends OffscreenCanvas {
  updateElementGeometry?(element: ElementImage, options?: { canvasTransform?: DOMMatrixInit; preserveHitTestOrder?: boolean; canvasClip?: DOMRectInit }): void;
}

interface Worker2D extends OffscreenCanvasRenderingContext2D {
  drawElementImage(element: ElementImage, ...args: Array<number | { preserveElementGeometry?: boolean }>): void;
}

type Init = { type: 'init'; canvas: OffscreenCanvas; paper: string };
type Paint = {
  type: 'paint';
  image: ElementImage;
  cssX: number;
  cssY: number;
  gridWidth: number;
  gridHeight: number;
  cssWidth: number;
  cssHeight: number;
};

let canvas: OffscreenHost | null = null;
let ctx: Worker2D | null = null;
let paper = '#f7fbf8';

function fail(error: unknown): void {
  const message = error instanceof Error ? error.message : 'The worker could not draw the slip';
  self.postMessage({ type: 'error', message });
}

self.onmessage = (event: MessageEvent<Init | Paint>) => {
  const data = event.data;
  if (data.type === 'init') {
    canvas = data.canvas;
    paper = data.paper;
    const context = canvas.getContext('2d');
    if (!context || typeof (context as Partial<Worker2D>).drawElementImage !== 'function') {
      fail(new Error('This worker context has no drawElementImage'));
      return;
    }
    ctx = context as Worker2D;
    return;
  }
  if (!canvas || !ctx) return;
  try {
    if (canvas.width !== data.gridWidth) canvas.width = data.gridWidth;
    if (canvas.height !== data.gridHeight) canvas.height = data.gridHeight;
    const scaleX = data.cssWidth > 0 ? data.gridWidth / data.cssWidth : 1;
    const scaleY = data.cssHeight > 0 ? data.gridHeight / data.cssHeight : 1;
    ctx.reset();
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // preserveElementGeometry: the worker's automatic geometry treats dx as CSS px,
    // which is only true when the grid matches CSS pixels. Set the CSS translation ourselves.
    ctx.drawElementImage(data.image, data.cssX * scaleX, data.cssY * scaleY, { preserveElementGeometry: true });
    const matrix = new DOMMatrix();
    matrix.e = data.cssX;
    matrix.f = data.cssY;
    canvas.updateElementGeometry?.(data.image, { canvasTransform: matrix });
    data.image.close();
    self.postMessage({ type: 'drawn' });
  } catch (error) {
    try {
      data.image.close();
    } catch {
      // The snapshot may already be closed or neutered.
    }
    fail(error);
  }
};
