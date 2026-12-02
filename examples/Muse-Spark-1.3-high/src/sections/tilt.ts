import type { CanvasHost, DrawableGL } from '../hic/types';
import { kick } from '../hic/paint';
import { fitCanvas } from '../hic/sizing';

/**
 * 03 The tilted noticeboard — WebGL upload + manual geometry.
 * Uses: texElementSubImage2D, updateElementGeometry, canvasClip,
 * hit-test order + preserveHitTestOrder, getElementTransform,
 * clearElementGeometry, preserveElementGeometry.
 */
const VS = `attribute vec2 p;attribute vec2 t;varying vec2 v;void main(){v=t;gl_Position=vec4(p,0.,1.);}`;
const FS = `precision mediump float;varying vec2 v;uniform sampler2D u;void main(){gl_FragColor=texture2D(u,v);}`;

function program(gl: WebGLRenderingContext): WebGLProgram | null {
  const vs = gl.createShader(gl.VERTEX_SHADER)!; gl.shaderSource(vs, VS); gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER)!; gl.shaderSource(fs, FS); gl.compileShader(fs);
  const pr = gl.createProgram()!; gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  return pr;
}

export function initTilt(): void {
  const canvas = document.getElementById('tiltCanvas') as CanvasHost | null;
  const readout = document.getElementById('tiltReadout');
  if (!canvas || !readout) return;
  canvas.setAttribute('content', 'drawable');

  const ember = document.createElement('div');
  ember.setAttribute('drawable', '');
  ember.className = 'stamp';
  ember.innerHTML = `<strong>EMBER NOTICE</strong><br><button type="button">Take a cutting</button>`;
  const pine = document.createElement('div');
  pine.setAttribute('drawable', '');
  pine.className = 'stamp';
  pine.innerHTML = `<strong>PINE NOTICE</strong><br><small>seed swap · Long Barn</small>`;
  canvas.append(ember, pine);

  const gl = canvas.getContext('webgl2') as (WebGL2RenderingContext & DrawableGL) | null;
  const uploader = gl && typeof gl.texElementSubImage2D === 'function' ? gl : null;
  if (!gl || !uploader) {
    readout.textContent = 'WebGL element upload unsupported here — notices remain live HTML.';
    return;
  }
  fitCanvas(canvas);

  const pr = program(gl);
  if (!pr) { readout.textContent = 'WebGL shader failed.'; return; }
  gl.useProgram(pr);

  // One pre-allocated texture per notice, sized from default size (rounded up).
  const mkTex = (el: Element): WebGLTexture | null => {
    const t = gl.createTexture();
    if (!t) return null;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    try {
      const d = (canvas as CanvasHost).getElementImageDefaultSize?.(el) as { width: number; height: number } | undefined;
      const w = Math.max(2, Math.ceil(d?.width ?? 256));
      const h = Math.max(2, Math.ceil(d?.height ?? 128));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    } catch { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); }
    return t;
  };
  const texA = mkTex(ember);
  const texP = mkTex(pine);

  // Corners in canvas CSS px, order [TL, TR, BR, BL] → strip (BL, BR, TL, TR).
  const quad = (corners: readonly (readonly [number, number])[]) => {
    const r = canvas.getBoundingClientRect();
    const toClip = ([x, y]: readonly [number, number]): [number, number] =>
      [(x / r.width) * 2 - 1, 1 - (y / r.height) * 2];
    const [TL, TR, BR, BL] = corners.map(toClip);
    const pos = new Float32Array([...BL, ...BR, ...TL, ...TR]);
    const tx = new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]);
    const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tb);
    gl.bufferData(gl.ARRAY_BUFFER, tx, gl.STATIC_DRAW);
    const lt = gl.getAttribLocation(pr, 't'); gl.enableVertexAttribArray(lt); gl.vertexAttribPointer(lt, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.deleteBuffer(pb); gl.deleteBuffer(tb);
  };

  let clipped = false;
  let keepOrder = false;
  let emberFront = true;
  let pinePinned = true;

  let shift = 0;
  // Place an element with translate + rotate + scale; return its canvas-px
  // corners [TL, TR, BR, BL]. The same matrix drives hit testing.
  const place = (el: HTMLElement, cx: number, cy: number, w: number, h: number, deg: number):
      readonly (readonly [number, number])[] => {
    const ew = el.offsetWidth || w;
    const eh = el.offsetHeight || h;
    const m = new DOMMatrix().translate(cx, cy).rotate(0, 0, deg).scale(w / ew, h / eh);
    const corners = [[0, 0], [ew, 0], [ew, eh], [0, eh]].map(([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(m);
      return [p.x, p.y] as const;
    });
    try {
      (canvas as CanvasHost).updateElementGeometry?.(el, {
        canvasTransform: m,
        ...(clipped ? { canvasClip: clippedRect() } : {}),
        ...(keepOrder ? { preserveHitTestOrder: true } : {}),
      });
    } catch { /* unsupported */ }
    return corners;
  };
  const clippedRect = () => {
    const r = canvas.getBoundingClientRect();
    return clipped ? new DOMRect(0, 0, r.width, 170) : new DOMRect();
  };

  const sync = () => {
    const r = canvas.getBoundingClientRect();
    const emberCorners = place(ember, 30 + shift, 40, r.width * 0.42, 170, -4);
    const pineCorners = pinePinned
      ? place(pine, r.width * 0.52, 90, r.width * 0.4, 150, 3)
      : null;
    // Upload snapshots, then draw back-to-front.
    try {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.937, 0.89, 0.776, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      const uni = gl.getUniformLocation(pr, 'u');
      const paint = (tex: WebGLTexture | null, el: Element, corners: readonly (readonly [number, number])[], crop?: boolean) => {
        if (!tex) return;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        try {
          if (crop) {
            // Explicit source-rect config (CSS px), pinned to the measured size.
            const d = (canvas as CanvasHost).getElementImageDefaultSize?.(el) as { width: number; height: number } | undefined;
            const sw = Math.max(1, Math.ceil(d?.width ?? 256));
            const sh = Math.max(1, Math.ceil(d?.height ?? 128));
            uploader.texElementSubImage2D!(gl.TEXTURE_2D, 0, 0, 0, el, { sx: 0, sy: 0, swidth: sw, sheight: sh, width: sw, height: sh });
          } else {
            uploader.texElementSubImage2D!(gl.TEXTURE_2D, 0, 0, 0, el);
          }
        } catch { /* skip */ }
        gl.uniform1i(uni, 0);
        quad(corners);
      };
      if (emberFront) {
        if (pineCorners) paint(texP, pine, pineCorners, true);
        paint(texA, ember, emberCorners);
      } else {
        paint(texA, ember, emberCorners);
        if (pineCorners) paint(texP, pine, pineCorners, true);
      }
      let t = 'identity';
      try { t = String((canvas as CanvasHost).getElementTransform?.(ember)); } catch { /* noop */ }
      readout.textContent = `WebGL: 2 textures (−4°/+3°) · clip ${clipped ? 'on (170px)' : 'off'} · front ${emberFront ? 'ember' : 'pine'} · keepOrder ${keepOrder} · pine ${pinePinned ? 'pinned' : 'unpinned'} · getElementTransform(ember) ≈ ${t.slice(0, 64)}…`;
    } catch { readout.textContent = 'WebGL paint failed.'; }
  };

  // Geometry never fires paint — re-kick by hand after every sync.
  (canvas as CanvasHost).addEventListener('paint', sync);
  sync(); kick(canvas);

  document.getElementById('clipBtn')?.addEventListener('click', (e) => {
    clipped = !clipped;
    (e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(clipped));
    sync(); kick(canvas);
  });
  document.getElementById('frontBtn')?.addEventListener('click', () => {
    // Draw + hit-test order follow the same sequence: last placed is on top
    // unless preserveHitTestOrder says otherwise.
    emberFront = !emberFront;
    sync(); kick(canvas);
  });
  document.getElementById('keepBtn')?.addEventListener('click', (e) => {
    keepOrder = !keepOrder;
    (e.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(keepOrder));
    sync(); kick(canvas);
  });
  document.getElementById('unpinBtn')?.addEventListener('click', () => {
    // clearElementGeometry removes an element from hit testing + drawing.
    try { (canvas as CanvasHost).clearElementGeometry?.(pine); } catch { /* noop */ }
    pinePinned = false;
    sync(); kick(canvas);
    readout.textContent += ' · pine unpinned (cleared; press “Bring ember forward” to re-pin)';
    if (!pinePinned) {
      // re-pin on next toggle
      const btn = document.getElementById('unpinBtn');
      btn?.addEventListener('click', () => { pinePinned = true; sync(); kick(canvas); }, { once: true });
    }
  });
  // Arrow keys slide the ember notice: same rotated placement, new offset.
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      shift += e.key === 'ArrowRight' ? 24 : -24;
      sync(); kick(canvas);
      e.preventDefault();
    }
  });
  ember.querySelector('button')?.addEventListener('click', () => {
    readout.textContent = 'Ember cutting taken — hit-tested through updateElementGeometry.';
  });
}
