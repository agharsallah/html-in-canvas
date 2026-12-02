import { el } from '../hic/dom';
import { elementGridSize, releaseToStage } from '../hic/measure';
import { createPaintLoop, elementChanged, listenPaint, requestPaint } from '../hic/paint';
import { prefersReducedMotion } from '../hic/support';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import { asDrawable, type DrawableGPUQueue } from '../hic/types';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

const WGSL = `
struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) mode: f32,
}
struct Uni { time: f32, highlight: f32, _pad: vec2f }

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var tex: texture_2d<f32>;
@group(0) @binding(2) var<uniform> u: Uni;

@vertex
fn vs(@location(0) ndc: vec2f, @location(1) uv: vec2f, @location(2) mode: f32) -> VsOut {
  var o: VsOut;
  o.pos = vec4f(ndc, 0.0, 1.0);
  o.uv = uv;
  o.mode = mode;
  return o;
}

@fragment
fn fs(frag: VsOut) -> @location(0) vec4f {
  // textureSample must run in uniform control flow, so both layers sample.
  let sample = textureSample(tex, samp, frag.uv);
  let t = u.time;
  let wave = sin(frag.uv.x * 9.0 + t * 0.8) * 0.015 + sin(frag.uv.y * 6.0 - t * 0.5) * 0.02;
  let y = frag.uv.y + wave;
  let deep = vec3f(0.04, 0.18, 0.24);
  let mid = vec3f(0.12, 0.42, 0.48);
  let foam = vec3f(0.78, 0.88, 0.82);
  let water = mix(deep, mid, smoothstep(0.15, 0.85, y));
  let crest = smoothstep(0.46, 0.5, y) * (1.0 - smoothstep(0.5, 0.56, y));
  let sea = vec4f(mix(water, foam, crest * 0.85), 1.0);
  let band = 1.0 - abs(frag.uv.y - u.highlight);
  let mark = smoothstep(0.82, 0.98, band);
  let card = vec4f(mix(sample.rgb, vec3f(0.94, 0.71, 0.16), mark * 0.28), sample.a);
  return select(card, sea, frag.mode < 0.5);
}
`;

function ndcRect(x: number, y: number, w: number, h: number, cssW: number, cssH: number): number[] {
  const x0 = (x / cssW) * 2 - 1;
  const x1 = ((x + w) / cssW) * 2 - 1;
  const y0 = 1 - (y / cssH) * 2;
  const y1 = 1 - ((y + h) / cssH) * 2;
  const mode = 1;
  return [
    x0, y0, 0, 0, mode, x1, y0, 1, 0, mode, x0, y1, 0, 1, mode,
    x0, y1, 0, 1, mode, x1, y0, 1, 0, mode, x1, y1, 1, 1, mode,
  ];
}

export const tidePlate: Plate = {
  id: 'tide',
  nav: 'Tide',
  layout: 'stack',
  tone: 'deep',
  mount(section, { brand, supported }) {
    const { stage, meta } = slots(section);
    const value = el('p', { id: 'tide-value', class: 'ql-tide-value' }, '');
    const rows = brand.tides.map((tide, index) =>
      el('li', { class: 'ql-tide-row', 'data-index': String(index) }, el('span', undefined, tide.hour), el('span', undefined, tide.height)),
    );
    const track = el('div', { class: 'ql-track', 'aria-hidden': 'true' });
    const card = el(
      'article',
      { id: 'tide-card', class: 'ql-tide', drawable: '' },
      el('p', { class: 'ql-ticket-kicker' }, `${brand.harbour} tide`),
      value,
      track,
      el('ul', { class: 'ql-tide-list' }, ...rows),
    );
    const range = el('input', {
      id: 'tide-range',
      class: 'ql-range ql-hit-only',
      type: 'range',
      min: '0',
      max: String(brand.tides.length - 1),
      step: '1',
      value: '2',
      drawable: '',
      'aria-label': 'Hour along the tide',
    });
    stage.append(card, range);
    const readout = el('p', { class: 'ql-quiet' }, '');
    meta.append(readout);

    const paintValue = () => {
      const index = Number(range.value);
      const tide = brand.tides[index] ?? brand.tides[0]!;
      value.textContent = `${tide.height} at ${tide.hour}`;
      range.setAttribute('aria-valuetext', `${tide.height} at ${tide.hour}`);
      rows.forEach((row, i) => row.classList.toggle('is-now', i === index));
      readout.textContent = `${tide.hour}, ${tide.height}.`;
    };
    paintValue();
    range.addEventListener('input', paintValue);

    const canvas = hostCanvas(stage, supported, 'ql-canvas-tide');
    if (!canvas) {
      range.classList.remove('ql-hit-only');
      return () => {};
    }
    if (!navigator.gpu) {
      releaseToStage(canvas, stage);
      range.classList.remove('ql-hit-only');
      readout.textContent = 'WebGPU is unavailable, so the tide stays HTML.';
      return () => {};
    }

    const host = asDrawable(canvas);
    let stopped = false;
    const disposers: Array<() => void> = [];
    const stop = () => {
      stopped = true;
      disposers.forEach((fn) => fn());
    };

    void (async () => {
      try {
      const adapter = await navigator.gpu.requestAdapter();
      const device = await adapter?.requestDevice();
      if (stopped) return;
      if (!device) {
        releaseToStage(canvas, stage);
        range.classList.remove('ql-hit-only');
        readout.textContent = 'WebGPU is unavailable, so the tide stays HTML.';
        return;
      }
      device.addEventListener('uncapturederror', (event) => {
        readout.textContent = event.error.message;
      });
      const context = canvas.getContext('webgpu');
      if (!context) {
        releaseToStage(canvas, stage);
        range.classList.remove('ql-hit-only');
        return;
      }
      const format = navigator.gpu.getPreferredCanvasFormat();
      context.configure({ device, format, alphaMode: 'opaque' });
      const module = device.createShaderModule({ code: WGSL });
      const pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: {
          module,
          entryPoint: 'vs',
          buffers: [
            {
              arrayStride: 20,
              attributes: [
                { shaderLocation: 0, offset: 0, format: 'float32x2' },
                { shaderLocation: 1, offset: 8, format: 'float32x2' },
                { shaderLocation: 2, offset: 16, format: 'float32' },
              ],
            },
          ],
        },
        fragment: {
          module,
          entryPoint: 'fs',
          targets: [
            {
              format,
              blend: {
                color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
              },
            },
          ],
        },
        primitive: { topology: 'triangle-list' },
      });
      const water = new Float32Array([
        -1, -1, 0, 1, 0, 1, -1, 1, 1, 0, -1, 1, 0, 0, 0,
        -1, 1, 0, 0, 0, 1, -1, 1, 1, 0, 1, 1, 1, 0, 0,
      ]);
      const vertexBuffer = device.createBuffer({ size: (water.length + 30) * 4, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });
      const uniform = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
      let texture = device.createTexture({
        size: { width: 1, height: 1 },
        format: 'rgba8unorm',
        usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
      });
      let texW = 1;
      let texH = 1;
      let bind = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: sampler },
          { binding: 1, resource: texture.createView() },
          { binding: 2, resource: { buffer: uniform } },
        ],
      });
      const queue = device.queue as DrawableGPUQueue;
      let size: CanvasSize | null = null;
      let needsUpload = true;
      let cardOnStack = false;
      const started = performance.now();
      const reduced = prefersReducedMotion();
      let onScreen = true;
      const loop = createPaintLoop(host, 34, () => onScreen && !reduced && document.visibilityState === 'visible');

      const ensureTexture = (width: number, height: number) => {
        if (width === texW && height === texH) return;
        texture.destroy();
        texture = device.createTexture({
          size: { width, height },
          format: 'rgba8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });
        texW = width;
        texH = height;
        bind = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: sampler },
            { binding: 1, resource: texture.createView() },
            { binding: 2, resource: { buffer: uniform } },
          ],
        });
      };

      const unlisten = listenPaint(canvas, (changed) => {
        if (!size) return;
        const grid = elementGridSize(canvas, card, size.scaleX, size.scaleY);
        const width = Math.max(1, Math.ceil(grid.width));
        const height = Math.max(1, Math.ceil(grid.height));
        if (width !== texW || height !== texH) needsUpload = true;
        if (needsUpload || elementChanged(changed, card)) {
          try {
            ensureTexture(width, height);
            const source = {
              source: card,
              sourceX: 0,
              sourceY: 0,
              sourceWidth: card.offsetWidth,
              sourceHeight: card.offsetHeight,
            };
            const destination = {
              texture,
              size: { width, height },
              origin: { x: 0, y: 0, z: 0 },
              mipLevel: 0,
              aspect: 'all' as const,
              colorSpace: 'srgb' as const,
              premultipliedAlpha: false,
            };
            if (typeof queue.drawElementImageToTexture === 'function') queue.drawElementImageToTexture(source, destination);
            else if (typeof queue.copyElementImageToTexture === 'function') queue.copyElementImageToTexture(source, destination);
            else throw new Error('No drawElementImageToTexture');
            needsUpload = false;
          } catch {
            needsUpload = true;
          }
        }

        const cssW = size.css.width;
        const cssH = size.css.height;
        const cardW = card.offsetWidth;
        const cardH = card.offsetHeight;
        const cardX = (cssW - cardW) / 2;
        const cardY = Math.max(24, (cssH - cardH) / 2);
        const cardVerts = new Float32Array(ndcRect(cardX, cardY, cardW, cardH, cssW, cssH));
        const combined = new Float32Array(water.length + cardVerts.length);
        combined.set(water);
        combined.set(cardVerts, water.length);
        device.queue.writeBuffer(vertexBuffer, 0, combined);
        const active = rows[Number(range.value)];
        const highlight = active ? (active.offsetTop + active.offsetHeight / 2) / Math.max(1, cardH) : 0.5;
        device.queue.writeBuffer(uniform, 0, new Float32Array([(performance.now() - started) / 1000, highlight, 0, 0]));

        const encoder = device.createCommandEncoder();
        const view = context.getCurrentTexture().createView();
        const pass = encoder.beginRenderPass({
          colorAttachments: [{ view, clearValue: { r: 0.04, g: 0.16, b: 0.22, a: 1 }, loadOp: 'clear', storeOp: 'store' }],
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bind);
        pass.setVertexBuffer(0, vertexBuffer);
        pass.draw(water.length / 5 + cardVerts.length / 5);
        pass.end();
        device.queue.submit([encoder.finish()]);

        const cardMatrix = new DOMMatrix();
        cardMatrix.e = cardX;
        cardMatrix.f = cardY;
        host.updateElementGeometry?.(card, { canvasTransform: cardMatrix, preserveHitTestOrder: cardOnStack });
        cardOnStack = true;
        const rangeMatrix = new DOMMatrix();
        rangeMatrix.e = cardX + track.offsetLeft;
        rangeMatrix.f = cardY + track.offsetTop;
        host.updateElementGeometry?.(range, { canvasTransform: rangeMatrix });
        loop.afterFrame();
      });

      const io = new IntersectionObserver(([entry]) => {
        onScreen = !!entry?.isIntersecting;
        if (onScreen) requestPaint(canvas);
      });
      io.observe(canvas);
      const stopSize = observeCanvasSize(canvas, (next) => {
        size = next;
        const width = track.offsetWidth;
        const height = track.offsetHeight;
        if (width > 0) range.style.width = `${width}px`;
        if (height > 0) range.style.height = `${height}px`;
        needsUpload = true;
        requestPaint(canvas);
      });
      requestPaint(canvas);
      disposers.push(() => {
        loop.stop();
        unlisten();
        stopSize();
        io.disconnect();
        texture.destroy();
        device.destroy();
      });
      } catch (error) {
        if (stopped) return;
        releaseToStage(canvas, stage);
        range.classList.remove('ql-hit-only');
        readout.textContent = error instanceof Error ? error.message : 'The tide shader failed, so the figures stay HTML.';
      }
    })();

    return stop;
  },
};
