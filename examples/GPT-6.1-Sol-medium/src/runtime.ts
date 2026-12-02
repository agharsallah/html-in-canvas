import { type CanvasPaintEvent, type HicCanvas, hicCanvas, supportsHic } from './api';
import { content, state } from './content';
import { escape } from './ui';

export interface Size { width: number; height: number; cssWidth: number; cssHeight: number; scaleX: number; scaleY: number }
export interface Renderer {
  draw(event: Pick<CanvasPaintEvent, 'changedElements'>, force: boolean): void;
  resize?(): void;
  dispose(): void;
}
export const surfaces: Surface[] = [];
export const diagnostics = new Map<string, { mode: string; paints: number; uploads: number; geometry: number; error: string }>();
const htmlRequested = new URLSearchParams(location.search).has('html');
export const nativeAvailable = supportsHic() && !htmlRequested && !matchMedia('(forced-colors: active)').matches;
let toastTimer = 0;
export function announce(message: string): void {
  const node = document.querySelector<HTMLElement>('#announcement')!;
  node.textContent = message;
  node.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => node.classList.remove('visible'), 4200);
}
export class Surface {
  readonly canvas: HicCanvas;
  readonly container: HTMLElement;
  readonly fallback: HTMLElement;
  readonly roots: HTMLElement[];
  size: Size = { width: 1, height: 1, cssWidth: 1, cssHeight: 1, scaleX: 1, scaleY: 1 };
  renderer?: Renderer;
  active = false;
  visible = true;
  private dirty = true;
  private renderOffscreen = false;
  private changed = new Set<Element>();
  private timer = 0;
  private observer?: ResizeObserver;
  private intersection?: IntersectionObserver;
  private watchdog = 0;
  readonly stats;
  constructor(readonly kind: string, id: string) {
    this.container = document.querySelector<HTMLElement>(`[data-surface="${kind}"]`)!;
    const canvas = document.querySelector<HTMLCanvasElement>(`#${id}`)!;
    this.canvas = nativeAvailable ? hicCanvas(canvas) : canvas as HicCanvas;
    this.fallback = this.container.querySelector<HTMLElement>('.surface-fallback')!;
    this.roots = Array.from(this.fallback.children).filter((el): el is HTMLElement => el instanceof HTMLElement);
    this.stats = { mode: 'HTML edition', paints: 0, uploads: 0, geometry: 0, error: '' };
    diagnostics.set(kind, this.stats);
    surfaces.push(this);
  }
  activate(renderer: Renderer, offscreen = false): void {
    this.renderer = renderer;
    this.active = true;
    this.stats.mode = `Native ${this.kind}`;
    this.canvas.setAttribute('content', 'drawable');
    this.canvas.setAttribute('layoutsubtree', '');
    this.roots.forEach(root => this.canvas.append(root));
    this.canvas.addEventListener('paint', this.paint);
    this.container.classList.add('native');
    this.observer = new ResizeObserver(([entry]) => {
      if (!entry || !this.active || entry.contentRect.width <= 0 || entry.contentRect.height <= 0) return;
      const { width: cssWidth, height: cssHeight } = entry.contentRect;
      const box = entry.devicePixelContentBoxSize?.[0];
      const width = Math.max(1, Math.round(box?.inlineSize ?? cssWidth * devicePixelRatio));
      const height = Math.max(1, Math.round(box?.blockSize ?? cssHeight * devicePixelRatio));
      this.size = { width, height, cssWidth, cssHeight, scaleX: width / cssWidth, scaleY: height / cssHeight };
      if (!offscreen && (this.canvas.width !== width || this.canvas.height !== height)) {
        this.canvas.width = width;
        this.canvas.height = height;
      }
      this.dirty = true;
      renderer.resize?.();
      this.request();
    });
    const boxSupported = 'devicePixelContentBoxSize' in ResizeObserverEntry.prototype;
    this.observer.observe(this.canvas, boxSupported ? { box: 'device-pixel-content-box' } : {});
    this.intersection = new IntersectionObserver(([entry]) => {
      this.visible = !!entry?.isIntersecting;
      if (this.visible) {
        this.request(true);
        if (!this.stats.paints) this.watchdog = window.setTimeout(() => {
          if (this.active && this.visible && !document.hidden && !this.stats.paints) this.fail('No initial paint event was delivered.');
        }, 3500);
      }
      else this.stopTimer();
    }, { rootMargin: '120px' });
    this.intersection.observe(this.canvas);
    this.watchdog = window.setTimeout(() => {
      if (this.active && this.visible && !document.hidden && !this.stats.paints) this.fail('The browser exposed the API but did not deliver a paint event.');
    }, 3500);
    this.request();
    updateStatus();
  }
  private paint = (event: Event): void => {
    if (!this.active) return;
    const paint = event as CanvasPaintEvent;
    paint.changedElements.forEach(el => this.changed.add(el));
    if ((!this.visible && !this.renderOffscreen) || document.hidden || this.size.cssWidth <= 1) return;
    this.stats.paints++;
    clearTimeout(this.watchdog);
    try {
      this.renderer?.draw({ changedElements: [...this.changed] }, this.dirty);
      this.changed.clear();
      this.dirty = false;
      this.renderOffscreen = false;
    } catch (error) {
      this.fail(error instanceof Error ? error.message : String(error));
      return;
    }
    if (this.kind === 'webgl' && state.motion) {
      this.stopTimer();
      this.timer = window.setTimeout(() => { this.timer = 0; this.request(); }, 1000 / 30);
    }
  };
  request(force = false, renderOffscreen = false): void {
    this.dirty ||= force;
    this.renderOffscreen ||= renderOffscreen;
    if (this.active && !document.hidden) this.canvas.requestPaint();
  }
  private stopTimer(): void { clearTimeout(this.timer); this.timer = 0 }
  fail(message: string): void {
    this.stats.error = message;
    this.stats.mode = 'HTML edition';
    console.error(`[Fieldwork:${this.kind}] ${message}`);
    this.restore();
    announce(`${this.kind}: ${message} Showing the accessible HTML edition.`);
  }
  restore(): void {
    if (this.active && this.kind !== 'worker') {
      this.canvas.querySelectorAll('[drawable]').forEach(element => {
        if (element.closest('canvas') === this.canvas) this.canvas.clearElementGeometry(element);
      });
    }
    this.active = false;
    this.stopTimer();
    clearTimeout(this.watchdog);
    this.observer?.disconnect();
    this.intersection?.disconnect();
    this.canvas.removeEventListener('paint', this.paint);
    this.renderer?.dispose();
    this.renderer = undefined;
    this.roots.forEach(root => this.fallback.append(root));
    this.canvas.setAttribute('content', 'fallback');
    this.canvas.removeAttribute('layoutsubtree');
    this.container.classList.remove('native');
    this.stats.mode = 'HTML edition';
    updateStatus();
  }
}
export function updateStatus(): void {
  const live = surfaces.filter(s => s.active).length;
  document.querySelector('#mode-label')!.textContent = live ? content.ui.native : content.ui.fallback;
  document.querySelector('#support-note')!.textContent = live ? content.ui.nativeNote : content.ui.fallbackNote;
  document.querySelectorAll<HTMLElement>('[data-status]').forEach(node => {
    const surface = surfaces.find(s => s.kind === node.dataset.status);
    node.textContent = surface?.active ? `LIVE ${surface.kind.toUpperCase()}` : 'HTML EDITION';
    node.dataset.native = String(!!surface?.active);
  });
}
export function refreshDiagnostics(): void {
  document.querySelector('#diagnostics')!.innerHTML = Array.from(diagnostics, ([name, d]) =>
    `<div class="diagnostic-row"><strong>${escape(name.toUpperCase())}</strong><span>${escape(d.mode)}<br>${d.paints} paints / ${d.uploads} uploads / ${d.geometry} geometry batches${d.error ? `<br>${escape(d.error)}` : ''}</span></div>`).join('');
}
export function requestAll(force = false): void { surfaces.forEach(s => s.request(force)) }
document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAll(true) });
