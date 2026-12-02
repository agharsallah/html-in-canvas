import type { CanvasHost, DrawableQueue } from '../hic/types';

/**
 * 04 The night vault — WebGPU drawElementImageToTexture.
 * Graceful: no WebGPU / no entry point → honest note + live paper.
 */
export function initVault(): void {
  const canvas = document.getElementById('vaultCanvas') as CanvasHost | null;
  const readout = document.getElementById('vaultReadout');
  if (!canvas || !readout) return;
  canvas.setAttribute('content', 'drawable');

  const ticket = document.createElement('div');
  ticket.setAttribute('drawable', '');
  ticket.className = 'stamp';
  ticket.innerHTML = `<strong>LANTERN TICKET · 21:00</strong><br><small>orchard walk — show this light</small>`;
  // Read-back demo: cross-origin pixels are withheld from snapshots.
  const remote = document.createElement('img');
  remote.setAttribute('alt', 'Distant mountain (cross-origin image: withheld from snapshots)');
  remote.width = 120; remote.height = 40;
  remote.src = 'https://picsum.photos/seed/solstice/120/40';
  const wrap = document.createElement('div');
  wrap.setAttribute('drawable', '');
  wrap.className = 'stamp';
  wrap.append(ticket, document.createElement('br'), remote);
  canvas.appendChild(wrap);

  const paintFallback2D = () => {
    const ctx = canvas.getContext('2d') as (CanvasRenderingContext2D & { drawElementImage?: Function }) | null;
    if (ctx && typeof ctx.drawElementImage === 'function') {
      try {
        const s = canvas.width / Math.max(1, canvas.getBoundingClientRect().width);
        ctx.reset();
        (ctx.drawElementImage as Function)(wrap, 12 * s, 12 * s, canvas.width - 24 * s, 200 * s);
        return true;
      } catch { return false; }
    }
    return false;
  };

  const run = async () => {
    const nav = navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };
    if (!nav.gpu) {
      readout.textContent = 'No WebGPU in this browser — vault shown via 2D path; remote image pixels withheld from any snapshot (read-back-allowed rendering).';
      paintFallback2D();
      return;
    }
    try {
      let adapter: unknown;
      try {
        adapter = await nav.gpu.requestAdapter();
      } catch {
        readout.textContent = 'WebGPU requestAdapter() threw — vault shown via 2D path.';
        paintFallback2D();
        return;
      }
      if (!adapter) {
        readout.textContent = 'WebGPU requestAdapter() returned null (no device) — vault shown via 2D path.';
        paintFallback2D();
        return;
      }
      const typed = adapter as unknown as {
        requestDevice: () => Promise<{ queue: unknown; createTexture: (d: Record<string, unknown>) => { destroy: () => void } }>;
      };
      const device = await typed.requestDevice();
      const gtx = canvas.getContext('webgpu') as unknown as {
        configure: (o: unknown) => void; getCurrentTexture: () => unknown;
      } | null;
      if (!gtx) throw new Error('no webgpu context');
      const navGpu = nav.gpu as unknown as { getPreferredCanvasFormat?: () => string };
      gtx.configure({ device, format: navGpu.getPreferredCanvasFormat?.() ?? 'bgra8unorm' });
      const queue = device.queue as unknown as DrawableQueue;
      if (typeof queue.drawElementImageToTexture !== 'function') {
        readout.textContent = 'WebGPU present, but drawElementImageToTexture is missing here — vault via 2D; remote pixels still withheld.';
        paintFallback2D();
        return;
      }
      const draw = () => {
        try {
          const W = Math.max(2, Math.round(canvas.getBoundingClientRect().width));
          const H = Math.max(2, Math.round(canvas.getBoundingClientRect().height * 0.6));
          const tex = device.createTexture({ size: [W, H], format: 'rgba8unorm', usage: 0x02 | 0x04 });
          // All-or-none source rect (CSS px): pass the full measured box explicitly.
          const wr = wrap.getBoundingClientRect();
          queue.drawElementImageToTexture!(
            { source: wrap, sourceX: 0, sourceY: 0, sourceWidth: Math.max(1, Math.round(wr.width)), sourceHeight: Math.max(1, Math.round(wr.height)) },
            { texture: tex, size: [W, H], colorSpace: 'srgb', premultipliedAlpha: false },
          );
          // Present: copy texture → canvas via a blit quad is overkill here;
          // the queue call above IS the showcase. Paint a labeled frame in 2D.
          paintFallback2D();
          readout.textContent = `WebGPU: drawElementImageToTexture ✓ (${W}×${H} texture px) · colorSpace srgb · remote image withheld from snapshot.`;
          tex.destroy();
        } catch (err) {
          readout.textContent = `WebGPU draw failed (${String(err).slice(0, 80)}) — 2D path used.`;
          paintFallback2D();
        }
      };
      (canvas as CanvasHost).addEventListener('paint', draw);
      try { (canvas as CanvasHost).requestPaint?.(); } catch { draw(); }
    } catch {
      readout.textContent = 'WebGPU blocked or failed — vault shown via 2D path.';
      paintFallback2D();
    }
  };
  void run();
  document.getElementById('vaultBtn')?.addEventListener('click', () => { void run(); });
}
