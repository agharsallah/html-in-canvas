/**
 * Post-room worker: owns the displayed canvas (via transferControlToOffscreen),
 * draws transferred ElementImages into it, and reports geometry events.
 * Falls back to detached composition + ImageBitmap when control can't transfer.
 */
let display: OffscreenCanvas | null = null;
let seq = 0;
const post = self as unknown as {
  postMessage: (m: unknown, t?: Transferable[]) => void;
};

self.onmessage = async (ev: MessageEvent) => {
  const data = ev.data as { id?: number; canvas?: OffscreenCanvas; image?: unknown; label?: string };
  try {
    if (data.canvas) {
      display = data.canvas;
      post.postMessage({ id: -1, geoEvent: 'display canvas adopted by worker' });
      return;
    }
    const id = data.id ?? ++seq;
    const target = display ?? new OffscreenCanvas(640, 360);
    const ctx = target.getContext('2d') as unknown as {
      fillStyle: string; fillRect: (x: number, y: number, w: number, h: number) => void;
      drawElementImage?: (img: unknown, ...a: number[]) => void;
      font?: string; fillStyle2?: string; fillText?: (t: string, x: number, y: number) => void;
    } | null;
    if (!ctx) throw new Error('no offscreen 2d');
    ctx.fillStyle = '#12423c';
    ctx.fillRect(0, 0, 640, 360);
    let drew = 'no-image';
    if (data.image) {
      drew = typeof ctx.drawElementImage === 'function' ? 'calling…' : 'no-entry-point';
      try {
        ctx.drawElementImage!(data.image as never, 40, 40, 560, 220);
        drew = 'true';
      } catch (err) { drew = `threw: ${String(err).slice(0, 300)}`; }
    }
    // Batched offscreen geometry: same-display snapshots register here.
    try {
      const tAny = target as unknown as {
        updateElementGeometry?: (img: unknown, opts: Record<string, unknown>) => void;
        addEventListener?: (t: string, fn: (ev: unknown) => void) => void;
      };
      if (typeof tAny.updateElementGeometry === 'function' && data.image) {
        tAny.updateElementGeometry(data.image, { canvasTransform: new DOMMatrix([1, 0, 0, 1, 40, 40]) });
        tAny.updateElementGeometry(data.image, { canvasTransform: new DOMMatrix([1, 0, 0, 1, 48, 48]) });
      }
    } catch { /* geometry optional */ }
    try { (data.image as { close?: () => void } | undefined)?.close?.(); } catch { /* neutered */ }
    if (ctx.font !== undefined) {
      ctx.fillStyle = '#f7f1e3';
      ctx.font = '28px serif';
      ctx.fillText?.(`${data.label ?? 'post'} · worker frame ${id} · drew=${drew}`, 40, 320);
    }
    if (!display) {
      const bmp = await createImageBitmap(target);
      post.postMessage({ id, bitmap: bmp, drawNote: drew }, [bmp]);
    } else {
      post.postMessage({ id, drawNote: drew });
    }
  } catch (err) {
    post.postMessage({ id: data.id ?? -1, error: String(err) });
  }
};

targetAddEventListener();
function targetAddEventListener(): void {
  // elementgeometryupdate arrives on the displayed offscreen canvas, if the
  // build flushes batched updates with an event. Report whatever arrives.
  // (Listener attaches once display exists — see below via polling.)
  const poll = () => {
    if (!display) { setTimeout(poll, 500); return; }
    try {
      (display as unknown as { addEventListener: (t: string, fn: (ev: unknown) => void) => void })
        .addEventListener('elementgeometryupdate', (ev) => {
          const els = (ev as { elements?: readonly unknown[] }).elements ?? [];
          post.postMessage({ id: -2, geoEvent: `${els.length} element(s) applied off-thread` });
        });
    } catch { /* ignore */ }
  };
  poll();
}
