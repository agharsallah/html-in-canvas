import { markDrawableHost } from '../hic/support';
import { el } from '../hic/dom';

export interface StageMount {
  stage: HTMLElement;
  controls: HTMLElement;
  meta: HTMLElement;
}

export function slots(section: HTMLElement): StageMount {
  const stage = section.querySelector('.ql-stage');
  const controls = section.querySelector('.ql-controls');
  const meta = section.querySelector('.ql-meta');
  if (!(stage instanceof HTMLElement) || !(controls instanceof HTMLElement) || !(meta instanceof HTMLElement)) {
    throw new Error('Plate section is missing its slots');
  }
  return { stage, controls, meta };
}

/** Move live nodes into a drawable canvas. Returns null when the plate stays HTML. */
export function hostCanvas(stage: HTMLElement, supported: boolean, className: string): HTMLCanvasElement | null {
  if (!supported) {
    stage.classList.add('ql-stage-plain');
    return null;
  }
  const canvas = el('canvas', { class: `ql-canvas ${className}` });
  markDrawableHost(canvas);
  const kids = [...stage.childNodes];
  stage.replaceChildren(canvas);
  kids.forEach((kid) => canvas.append(kid));
  return canvas;
}
