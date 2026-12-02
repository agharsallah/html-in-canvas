import { type Hic2D, hicCanvas } from './api';
import { state, content } from './content';
import { Surface, nativeAvailable, type Renderer } from './runtime';

export function initTwoD(surface: Surface): void {
  if (!nativeAvailable) return;
  const context = surface.canvas.getContext('2d');
  if (!context || !('drawElementImage' in context)) return;
  const ctx = context as Hic2D;
  const sheet = surface.roots[0]!;
  const stamp = sheet.querySelector<HTMLElement>('#sheet-stamp')!;
  const stampAnchor = stamp.parentElement!;
  const weather = hicCanvas(sheet.querySelector<HTMLCanvasElement>('#weather-canvas')!);
  const weatherReading = weather.querySelector<HTMLElement>('#weather-reading')!;
  const weatherCtx = weather.getContext('2d') as Hic2D | null;
  if (!weatherCtx) { surface.fail('The weather canvas could not initialize.'); return }
  weather.setAttribute('content', 'drawable');
  weather.setAttribute('layoutsubtree', '');
  const weatherPaint = () => {
    weatherCtx.reset();
    weatherCtx.drawElementImage(weatherReading, 0, 0);
  };
  weather.onpaint = weatherPaint;
  const weatherSize = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const box = entry.devicePixelContentBoxSize?.[0];
    weather.width = Math.round(box?.inlineSize ?? entry.contentRect.width * devicePixelRatio);
    weather.height = Math.round(box?.blockSize ?? entry.contentRect.height * devicePixelRatio);
    weather.requestPaint();
  });
  weatherSize.observe(weather, 'devicePixelContentBoxSize' in ResizeObserverEntry.prototype ? { box: 'device-pixel-content-box' } : {});
  const renderer: Renderer = {
    draw() {
      ctx.reset();
      const { width, height, cssWidth, cssHeight, scaleX, scaleY } = surface.size;
      const ew = sheet.offsetWidth, eh = sheet.offsetHeight;
      const scale = Math.min(1, (cssWidth - 52) / ew, (cssHeight - 72) / eh);
      const x = (cssWidth - ew * scale) / 2, y = (cssHeight - eh * scale) / 2 - 8;
      ctx.fillStyle = '#e6e9d9';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate((x + ew * scale / 2) * scaleX, (y + eh * scale / 2) * scaleY);
      ctx.rotate(-0.055);
      ctx.translate(-ew * scale * scaleX / 2, -eh * scale * scaleY / 2);
      ctx.shadowColor = '#233c2e20'; ctx.shadowBlur = 16 * scaleX; ctx.shadowOffsetY = 9 * scaleY;
      ctx.drawElementImage(sheet, 0, 0, ew * scale * scaleX, eh * scale * scaleY);
      ctx.shadowColor = 'transparent';
      const sw = stamp.offsetWidth, sh = stamp.offsetHeight;
      const stampX = state.stampMoved ? 26 : ew - sw - 25;
      const stampY = state.stampMoved ? 267 : 172;
      const stampHeight = state.inspect ? sh * .72 : sh;
      const canvasClip = { x: 0, y: 0, width: sw, height: stampHeight };
      ctx.save();
      if (state.inspect) {
        ctx.beginPath();
        ctx.rect(stampX * scale * scaleX, stampY * scale * scaleY, sw * scale * scaleX, stampHeight * scale * scaleY);
        ctx.clip();
      }
      ctx.drawElementImage(stamp, stampX * scale * scaleX, stampY * scale * scaleY, sw * scale * scaleX, sh * scale * scaleY);
      ctx.restore();
      const focus = new Path2D();
      focus.ellipse((stampX + sw / 2) * scale * scaleX, (stampY + stampHeight / 2) * scale * scaleY, (sw / 2 + 5) * scale * scaleX, (stampHeight / 2 + 5) * scale * scaleY, 0, 0, Math.PI * 2);
      ctx.drawFocusIfNeeded(focus, stamp.querySelector('button')!);
      surface.canvas.updateElementGeometry(sheet, { preserveHitTestOrder: true });
      ctx.restore();

      // Decorative copies must never relocate the sheet's live input geometry.
      ctx.save();
      ctx.globalAlpha = .12;
      ctx.translate(x * scaleX, (y + eh * scale + 19) * scaleY);
      ctx.scale(1, -.14);
      ctx.drawElementImage(sheet, 0, 0, ew * scale * scaleX, eh * scale * scaleY, { preserveElementGeometry: true });
      ctx.restore();
      if (state.inspect) {
        const lx = cssWidth - 152, ly = cssHeight - 164;
        ctx.save();
        ctx.beginPath(); ctx.arc((lx + 61) * scaleX, (ly + 61) * scaleY, 62 * scaleX, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = '#fffdf0'; ctx.fillRect(lx * scaleX, ly * scaleY, 124 * scaleX, 124 * scaleY);
        ctx.drawElementImage(sheet, 30, 40, 124, 96, lx * scaleX, ly * scaleY, 124 * scaleX, 96 * scaleY, { preserveElementGeometry: true });
        ctx.restore();
        ctx.strokeStyle = content.colors.blue; ctx.lineWidth = 3 * scaleX;
        ctx.beginPath(); ctx.arc((lx + 61) * scaleX, (ly + 61) * scaleY, 62 * scaleX, 0, Math.PI * 2); ctx.stroke();
      }
      // A border swatch retains the sheet's CSS shadow outside its border box.
      if (state.stampMoved) {
        ctx.save();
        ctx.translate(17 * scaleX, (cssHeight - 53) * scaleY);
        ctx.drawElementImage(sheet, -8, -8, 132, 24, 0, 0, { preserveElementGeometry: true });
        ctx.restore();
      }
      surface.canvas.updateElementGeometry(stamp, { canvasClip });
    },
    dispose() {
      stampAnchor.append(stamp);
      weatherSize.disconnect(); weather.onpaint = null;
      weatherReading.removeAttribute('drawable');
      weather.removeAttribute('content'); weather.removeAttribute('layoutsubtree');
    },
  };
  surface.activate(renderer);
  surface.canvas.append(stamp);
  weather.requestPaint();
}
