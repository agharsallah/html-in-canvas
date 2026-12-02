import { asDrawable, type Drawable2D, type ElementImageDefaultSize } from './types';

export function elementGridSize(
  canvas: HTMLCanvasElement,
  element: HTMLElement,
  scaleX: number,
  scaleY: number,
): ElementImageDefaultSize {
  const host = asDrawable(canvas);
  try {
    const size = host.getElementImageDefaultSize?.(element);
    if (size && size.width > 0 && size.height > 0) return size;
  } catch {
    // No snapshot yet. Layout size × scale is the same unit (canvas grid px).
  }
  return { width: element.offsetWidth * scaleX, height: element.offsetHeight * scaleY };
}

export function drawable2d(canvas: HTMLCanvasElement): Drawable2D | null {
  const context = canvas.getContext('2d');
  if (!context || typeof (context as Partial<Drawable2D>).drawElementImage !== 'function') return null;
  return context as Drawable2D;
}

export function releaseToStage(canvas: HTMLCanvasElement, stage: HTMLElement): void {
  const kids = [...canvas.childNodes];
  canvas.replaceWith(...kids);
  stage.classList.add('ql-stage-plain');
}
