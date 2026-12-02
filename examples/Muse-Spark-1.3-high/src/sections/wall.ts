import type { CanvasHost, Drawable2D } from '../hic/types';
import { onPaint, kick } from '../hic/paint';
import { fitCanvas, canvasToCssScale } from '../hic/sizing';
import { content } from '../content';

/**
 * 01 The seed wall — all four drawElementImage overloads + nested drawables.
 * 3-arg, 5-arg, 9-arg (source crop), 7-arg (source + position) each do a job.
 */
export function initWall(): void {
  const canvas = document.getElementById('wallCanvas') as CanvasHost | null;
  const row = document.getElementById('packetRow');
  const readout = document.getElementById('wallReadout');
  if (!canvas || !row || !readout) return;
  canvas.setAttribute('content', 'drawable');

  const els = content.packets.map((p) => {
    const d = document.createElement('div');
    d.setAttribute('drawable', '');
    d.className = 'packet';
    d.innerHTML = `<div class="swatch" style="background:${p.tint}"></div><div class="pbody"><h4>${p.name}</h4><p class="latin">${p.latin}</p><p>${p.blurb}</p><div class="meta"><span>${p.sow}</span><span>${p.price}</span></div><button type="button">Add to satchel</button></div>`;
    return d;
  });
  // Nested drawable: one word inside packet 0 gets its own effect.
  const spark = document.createElement('em');
  spark.setAttribute('drawable', '');
  spark.textContent = 'you';
  spark.style.cssText = 'font-style:normal;background:#e2a63d;padding:0 6px;border:1px solid #1d1a13;border-radius:6px;';
  els[0].querySelector('.pbody')?.append(spark);
  canvas.append(...els);

  const ctx = canvas.getContext('2d') as Drawable2D | null;
  const canDraw = !!ctx && typeof ctx.drawElementImage === 'function';
  let sparkle = false;
  let paints = 0;

  const draw = () => {
    if (!ctx || !canDraw) return;
    paints += 1;
    try {
      const s = canvasToCssScale(canvas);
      ctx.reset();
      ctx.fillStyle = '#f7f1e3';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const W = canvas.width, col = W / 2, rowH = canvas.height / 2;
      // 3-arg: natural-size packet.
      ctx.drawElementImage!(els[0], 10 * s, 10 * s);
      // 5-arg: scaled packet fills its quadrant.
      ctx.drawElementImage!(els[1], col + 10 * s, 10 * s, col - 20 * s, rowH - 20 * s);
      // 9-arg: source-rect crop — top band of packet 2 (CSS px source).
      ctx.drawElementImage!(els[2], 0, 0, 300, 90, 10 * s, rowH + 10 * s, col - 20 * s, 70 * s);
      // 7-arg: source crop + position (detail card, natural dest size).
      ctx.drawElementImage!(els[3], 0, 0, 200, 120, col + 10 * s, rowH + 10 * s);
      // Nested drawable on its own call — with a marigold halo when sparked.
      if (sparkle) { ctx.save(); ctx.shadowColor = '#e2a63d'; ctx.shadowBlur = 24 * s; }
      ctx.drawElementImage!(spark, col - 60 * s, rowH - 30 * s);
      if (sparkle) ctx.restore();
      // preserveElementGeometry: an encore copy that must NOT move the hit box.
      ctx.drawElementImage!(spark, col - 60 * s, rowH + 6 * s, { preserveElementGeometry: true });
      // Focus ring for whichever live control has focus under this canvas.
      try {
        const active = document.activeElement;
        if (active && canvas.contains(active) && typeof (ctx as unknown as { drawFocusIfNeeded?: (e: Element) => void }).drawFocusIfNeeded === 'function') {
          (ctx as unknown as { drawFocusIfNeeded: (e: Element) => void }).drawFocusIfNeeded(active);
        }
      } catch { /* noop */ }
      readout.textContent = `Wall repaints: ${paints} · 4 overloads live · sparkle ${sparkle ? 'on' : 'off'}`;
    } catch { /* noop */ }
  };

  if (canDraw) {
    fitCanvas(canvas);
    onPaint(canvas, draw);
    kick(canvas);
  } else {
    readout.textContent = 'Element drawing unsupported — packets listed as paper.';
    row.append(...els.map((e) => e.cloneNode(true) as HTMLElement));
  }

  document.getElementById('wallShuffle')?.addEventListener('click', () => {
    els.forEach((e, i) => {
      const meta = e.querySelector('.meta span:last-child');
      if (meta) meta.textContent = `$${2 + ((i + paints) % 4)}`;
    });
    kick(canvas);
  });
  document.getElementById('wallSparkle')?.addEventListener('click', (e) => {
    sparkle = !sparkle;
    (e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(sparkle));
    kick(canvas);
  });
  // Packet buttons stay live: delegate from the canvas subtree.
  canvas.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b) readout.textContent = `Satchel: ${(b.closest('.packet')?.querySelector('h4')?.textContent ?? 'seeds')} added — the button is real HTML under the canvas.`;
  });
}
