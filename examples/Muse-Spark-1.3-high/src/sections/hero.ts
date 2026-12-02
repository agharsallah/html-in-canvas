import type { CanvasHost, Drawable2D, PaintEvent } from '../hic/types';
import { onPaint, kick } from '../hic/paint';
import { fitCanvas, canvasToCssScale } from '../hic/sizing';

/**
 * Fig. A — fair ticket poster on a 2D canvas.
 * Uses: content="drawable", drawable, nested drawables, paint event,
 * changedElements, requestPaint, next-frame rule, reverse tree order,
 * drawElementImage overloads (3/5/9-arg + nested call).
 */
export function initHero(): void {
  const canvas = document.getElementById('heroCanvas') as CanvasHost | null;
  const readout = document.getElementById('heroReadout');
  const changed = document.getElementById('heroChanged');
  if (!canvas || !readout) return;
  canvas.setAttribute('content', 'drawable');

  // --- Drawable HTML lives INSIDE the canvas (fallback content elsewhere). ---
  const ticket = document.createElement('div');
  ticket.setAttribute('drawable', '');
  ticket.className = 'stamp';
  ticket.innerHTML = `<strong>SOLSTICE FAIR · ADMIT ONE</strong><br><span data-clock>—</span><br><small>Long Barn · bring seeds to swap</small> <em drawable data-spark>you’re invited</em>`;
  const table = document.createElement('div');
  table.setAttribute('drawable', '');
  table.className = 'stamp';
  table.innerHTML = `<strong>TIMETABLE</strong><br>10:00 circle · 11:30 workshop · 14:00 supper`;
  const inner = document.createElement('canvas');
  inner.setAttribute('content', 'drawable');
  inner.setAttribute('drawable', '');
  inner.id = 'heroInner';
  inner.setAttribute('aria-label', 'Nested canvas: pressed-flower seal');
  const leaf = document.createElement('div');
  leaf.setAttribute('drawable', '');
  leaf.className = 'stamp';
  leaf.textContent = '❋ pressed-flower seal';
  inner.appendChild(leaf);
  canvas.append(ticket, table, inner);

  const ctx = canvas.getContext('2d') as Drawable2D | null;
  const canDraw = !!ctx && typeof ctx.drawElementImage === 'function';
  const order: string[] = [];

  // Nested canvas paints first (reverse tree order): prove it in the log.
  const innerCtx = inner.getContext('2d') as Drawable2D | null;
  if (innerCtx && typeof innerCtx.drawElementImage === 'function') {
    (inner as unknown as CanvasHost).addEventListener('paint', () => {
      try {
        innerCtx.reset();
        innerCtx.drawElementImage!(leaf, 4, 4);
        order.push('inner');
      } catch { /* noop */ }
    });
  }

  let paints = 0;
  const order0: string[] = [];
  let cropped = false;
  let lagArmed = false;
  let lagValue = 0;
  let ticking = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const draw = (changedEls: readonly Element[], _ev: PaintEvent) => {
    if (!ctx || !canDraw) return;
    paints += 1;
    order.push('outer');
    try {
      const s = canvasToCssScale(canvas);
      ctx.reset();
      ctx.fillStyle = '#efe3cb';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const W = canvas.width, H = canvas.height;
      // 3-arg overload: ticket at natural size, top-left.
      ctx.drawElementImage!(ticket, 12 * s, 12 * s);
      if (!cropped) {
        // 5-arg overload: timetable scaled to a band.
        ctx.drawElementImage!(table, 12 * s, H * 0.52, W - 24 * s, 96 * s);
      } else {
        // 9-arg overload: source-rect crop (first half of the timetable, CSS px).
        ctx.drawElementImage!(table, 0, 0, 220, 40, 12 * s, H * 0.52, W - 24 * s, 60 * s);
      }
      // Nested drawable drawn with its own call (excluded from ancestors).
      const spark = ticket.querySelector('[data-spark]');
      if (spark) ctx.drawElementImage!(spark, W - 150 * s, 16 * s);
      // Next-frame rule: a DOM write here lands next frame, so the painted
      // number always lags the counter by one.
      if (lagArmed) {
        lagValue += 1;
        const el = table.querySelector('strong');
        if (el) el.textContent = `TIMETABLE · frame ${lagValue}`;
      }
      if (paints === 2) order0.push(...order.slice(0, 2));
      const start = order0.length ? `starts ${order0.join(' → ')}${order0[0] === 'inner' ? ' ✓ nested first' : ''} · ` : '';
      readout.textContent = `Paint events: ${paints} · ${start}recent: ${order.slice(-4).join(' → ')}`;
      if (changed) {
        const names = changedEls.map((e) => (e as HTMLElement).tagName.toLowerCase()).slice(0, 4);
        changed.textContent = `changedElements: ${names.length ? names.join(', ') : '—'} (idempotent handler)`;
      }
    } catch (err) {
      readout.textContent = `Paint event ${paints} failed: ${String(err).slice(0, 120)}`;
    }
  };

  if (canDraw) {
    fitCanvas(canvas);
    onPaint(canvas, draw);
    kick(canvas);
  } else {
    readout.textContent = '2D element drawing unsupported — ticket shown as paper below.';
  }

  // Ticking clock: DOM edit → snapshot differs → paint fires.
  const clockTick = () => {
    const el = ticket.querySelector('[data-clock]');
    if (el) el.textContent = new Date().toLocaleTimeString();
    if (ticking) kick(canvas);
  };
  const timer = window.setInterval(() => { if (ticking) clockTick(); }, 1000);
  void timer;

  document.getElementById('tickBtn')?.addEventListener('click', (e) => {
    ticking = !ticking;
    const b = e.currentTarget as HTMLButtonElement;
    b.setAttribute('aria-pressed', String(ticking));
    b.textContent = ticking ? 'Pause the clock' : 'Resume the clock';
    if (ticking) clockTick();
  });
  document.getElementById('cropBtn')?.addEventListener('click', (e) => {
    cropped = !cropped;
    (e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(cropped));
    kick(canvas);
  });
  document.getElementById('lagBtn')?.addEventListener('click', () => {
    lagArmed = true; lagValue = 0;
    kick(canvas);
    readout.textContent += ' · lag demo armed: watch TIMETABLE trail by one frame';
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'c' || e.key === 'C') { cropped = !cropped; kick(canvas); }
  });
}
