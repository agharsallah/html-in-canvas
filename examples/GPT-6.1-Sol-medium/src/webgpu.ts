import { type HicQueue } from './api';
import { state } from './content';
import { flatMatrix } from './geometry';
import { Surface, nativeAvailable, type Renderer } from './runtime';

const shader = `
struct Params { resolution: vec2f, position: vec2f, cardSize: vec2f, light: f32, padding: f32 };
@group(0) @binding(0) var image: texture_2d<f32>;
@group(0) @binding(1) var imageSampler: sampler;
@group(0) @binding(2) var<uniform> params: Params;
struct Varying { @builtin(position) position: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> Varying {
  let points = array<vec2f, 3>(vec2f(-1., -1.), vec2f(3., -1.), vec2f(-1., 3.));
  var out: Varying;
  out.position = vec4f(points[i], 0., 1.);
  out.uv = vec2f((points[i].x + 1.) * .5, (1. - points[i].y) * .5);
  return out;
}
@fragment fn fs(input: Varying) -> @location(0) vec4f {
  let px = input.uv * params.resolution;
  let uv = (px - params.position) / params.cardSize;
  let glow = exp(-length((uv - vec2f(.5, .26)) * vec2f(.8, 1.)) * 2.6) * params.light;
  var base = mix(vec3f(.89, .91, .82), vec3f(.91, .94, .66), glow);
  if (all(uv >= vec2f(0.)) && all(uv <= vec2f(1.))) {
    let ink = textureSampleLevel(image, imageSampler, uv, 0.);
    // The light changes color, not coordinates: native hit testing stays exact.
    let sunwash = vec3f(1., .97, .77);
    let lit = mix(ink.rgb, ink.rgb * sunwash, params.light * .22);
    return vec4f(mix(base, lit, ink.a), 1.);
  }
  return vec4f(base, 1.);
}`;
export async function initWebGPU(surface: Surface): Promise<void> {
  if (!nativeAvailable || !navigator.gpu) return;
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) { surface.stats.mode = 'HTML edition — no WebGPU adapter'; return }
  const device = await adapter.requestDevice();
  if (!('drawElementImageToTexture' in device.queue)) {
    surface.stats.mode = 'HTML edition — WebGPU upload unavailable'; device.destroy(); return;
  }
  const queue = device.queue as HicQueue;
  const context = surface.canvas.getContext('webgpu');
  if (!context) { surface.fail('WebGPU canvas context unavailable.'); device.destroy(); return }
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  const module = device.createShaderModule({ code: shader });
  const compilation = await module.getCompilationInfo();
  const compileErrors = compilation.messages.filter(message => message.type === 'error');
  if (compileErrors.length) {
    context.unconfigure(); device.destroy();
    throw new Error(compileErrors.map(message => `WGSL ${message.lineNum}:${message.linePos} ${message.message}`).join('; '));
  }
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto', vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  });
  const uniform = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const card = surface.roots[0]!;
  let texture: GPUTexture | undefined, bindGroup: GPUBindGroup | undefined;
  let allocatedWidth = 0, allocatedHeight = 0, disposed = false;
  const uncaptured = (event: GPUUncapturedErrorEvent) => surface.fail(`WebGPU: ${event.error.message}`);
  device.addEventListener('uncapturederror', uncaptured);
  void device.lost.then(info => { if (!disposed) surface.fail(`WebGPU device lost: ${info.message}`) });
  const renderer: Renderer = {
    draw(event, force) {
      const natural = surface.canvas.getElementImageDefaultSize(card);
      const width = Math.ceil(natural.width), height = Math.ceil(natural.height);
      const reallocate = width !== allocatedWidth || height !== allocatedHeight;
      if (reallocate) {
        texture?.destroy();
        texture = device.createTexture({
          size: [width, height], format: 'rgba8unorm',
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });
        allocatedWidth = width; allocatedHeight = height;
        bindGroup = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: texture.createView() }, { binding: 1, resource: sampler }, { binding: 2, resource: { buffer: uniform } }],
        });
      }
      if (!texture || !bindGroup) throw new Error('Light texture not allocated.');
      if (reallocate || force || event.changedElements.includes(card)) {
        queue.drawElementImageToTexture({
          source: card, sourceX: 0, sourceY: 0, sourceWidth: card.offsetWidth, sourceHeight: card.offsetHeight,
        }, {
          texture, size: [width, height, 1], origin: [0, 0, 0], mipLevel: 0, aspect: 'all',
          colorSpace: 'srgb', premultipliedAlpha: false,
        });
        surface.stats.uploads++;
      }
      const { cssWidth, cssHeight } = surface.size;
      const x = (cssWidth - card.offsetWidth) / 2, y = (cssHeight - card.offsetHeight) / 2;
      device.queue.writeBuffer(uniform, 0, new Float32Array([cssWidth, cssHeight, x, y, card.offsetWidth, card.offsetHeight, state.light / 100, 0]));
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({ colorAttachments: [{
        view: context.getCurrentTexture().createView(), clearValue: [0.92, 0.93, 0.87, 1], loadOp: 'clear', storeOp: 'store',
      }] });
      pass.setPipeline(pipeline); pass.setBindGroup(0, bindGroup); pass.draw(3); pass.end();
      queue.submit([encoder.finish()]);
      surface.canvas.updateElementGeometry(card, { canvasTransform: flatMatrix(x, y) });
    },
    dispose() {
      disposed = true;
      device.removeEventListener('uncapturederror', uncaptured);
      texture?.destroy(); uniform.destroy(); context.unconfigure(); device.destroy();
    },
  };
  surface.activate(renderer);
}
