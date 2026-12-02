import type { CanvasHost, Drawable2D } from '../hic/types';
import { onPaint, kick } from '../hic/paint';
import { fitCanvas, canvasToCssScale } from '../hic/sizing';

/** 02 Paper sizes & grains — grid vs CSS px, DPR, getElementImageDefaultSize. */
export function initUnits(): void {
  const canvas = document.getElementById('unitsCanvas') as CanvasHost | null;
  const readout = document.getElementById('unitsReadout');
  if (!canvas || !readout) return;
  canvas.setAttribute('content', 'drawable');

  const card = document.createElement('div');
  card.setAttribute('drawable', '');
  card.className = 'stamp';
  card.style.width = '240px';
  card.innerHTML = `<strong>RULER CARD · 240 CSS px wide</strong><br><small>offsetWidth vs bitmap size</small>`;
  canvas.appendChild(card);

  const ctx = canvas.getContext('2d') as Drawable2D | null;
  const canDraw = !!ctx && typeof ctx.drawElementImage === 'function';

  const measure = () => {
    const r = canvas.getBoundingClientRect();
    const s = canvasToCssScale(canvas);
    let def = '—';
    try { def = JSON.stringify(canvas.getElementImageDefaultSize?.(card) ?? 'n/a'); } catch { def = 'threw'; }
    readout.innerHTML = `canvas <code>${canvas.width}×${canvas.height}</code> grid px · ` +
      `css <code>${Math.round(r.width)}×${Math.round(r.height)}</code> · scale <code>${s.toFixed(2)}</code> · ` +
      `card offsetWidth <code>${card.offsetWidth}</code> · defaultSize <code>${def}</code>`;
  };

  if (canDraw) {
    fitCanvas(canvas);
    const draw = () => {
      if (!ctx) return;
      try {
        const s = canvasToCssScale(canvas);
        ctx.reset();
        ctx.fillStyle = '#efe3cb';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // Same card twice: once at CSS-true size, once doubled in grid px.
        ctx.drawElementImage!(card, 12 * s, 12 * s, 240 * s, 90 * s);
        ctx.drawElementImage!(card, 280 * s, 12 * s, 480 * s, 180 * s);
        ctx.fillStyle = '#12423c';
        ctx.font = `${12 * s}px monospace`;
        ctx.fillText('240 CSS px', 12 * s, (12 + 108) * s);
        ctx.fillText('480 grid px (2×, softer if DPR=1)', 280 * s, (12 + 198) * s);
        measure();
      } catch { /* noop */ }
    };
    onPaint(canvas, draw);
    kick(canvas);
  } else {
    readout.textContent = 'Element drawing unsupported — measurements use live DOM only.';
    measure();
  }
  document.getElementById('unitsBtn')?.addEventListener('click', () => { measure(); kick(canvas); });
}
