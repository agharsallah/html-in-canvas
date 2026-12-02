import { type HicGL } from './api';
import { state } from './content';
import { specimenMatrix } from './geometry';
import { type Renderer, Surface, nativeAvailable } from './runtime';

const vertex = `#version 300 es
precision highp float;
in vec2 uvIn;
uniform mat4 geometry;
uniform vec2 elementSize;
uniform vec2 viewport;
out vec2 uv;
void main() {
  vec4 screen = geometry * vec4(uvIn * elementSize, 0., 1.);
  gl_Position = vec4(2. * screen.x / viewport.x - screen.w, screen.w - 2. * screen.y / viewport.y, 0., screen.w);
  uv = uvIn;
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D image;
uniform float time;
out vec4 color;
void main() {
  vec4 ink = texture(image, vec2(uv.x, 1. - uv.y));
  float sheen = pow(max(0., 1. - abs(uv.x - .62 - sin(time * .4) * .08) * 7.), 4.) * .055;
  color = vec4(mix(ink.rgb, vec3(.94, .96, .81), sheen), ink.a);
}`;
function shader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const result = gl.createShader(type);
  if (!result) throw new Error('Could not allocate shader.');
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
    const error = gl.getShaderInfoLog(result);
    gl.deleteShader(result);
    throw new Error(`Shader compile failed: ${error}`);
  }
  return result;
}
export function initWebGL(surface: Surface): void {
  if (!nativeAvailable) return;
  const context = surface.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false });
  if (!context || !('texElementSubImage2D' in context)) {
    surface.stats.mode = 'HTML edition — WebGL upload unavailable';
    return;
  }
  const gl = context as HicGL;
  const card = surface.roots[0]!;
  const program = gl.createProgram();
  const texture = gl.createTexture();
  const buffer = gl.createBuffer();
  if (!program || !texture || !buffer) { surface.fail('WebGL resource allocation failed.'); return }
  try {
    const vs = shader(gl, gl.VERTEX_SHADER, vertex), fs = shader(gl, gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Shader link failed: ${gl.getProgramInfoLog(program)}`);
  } catch (error) {
    gl.deleteProgram(program); gl.deleteTexture(texture); gl.deleteBuffer(buffer);
    surface.fail(String(error)); return;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const location = gl.getAttribLocation(program, 'uvIn');
  gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const uniforms = {
    geometry: gl.getUniformLocation(program, 'geometry'), elementSize: gl.getUniformLocation(program, 'elementSize'),
    viewport: gl.getUniformLocation(program, 'viewport'), time: gl.getUniformLocation(program, 'time'),
  };
  let allocatedWidth = 0, allocatedHeight = 0;
  const lost = (event: Event) => { event.preventDefault(); surface.fail('The WebGL context was lost.') };
  surface.canvas.addEventListener('webglcontextlost', lost);
  const renderer: Renderer = {
    draw(event, force) {
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const natural = surface.canvas.getElementImageDefaultSize(card);
      const width = Math.ceil(natural.width), height = Math.ceil(natural.height);
      const reallocate = width !== allocatedWidth || height !== allocatedHeight;
      if (reallocate) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        allocatedWidth = width; allocatedHeight = height;
      }
      if (reallocate || force || event.changedElements.includes(card)) {
        gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, card, {
          sx: 0, sy: 0, swidth: card.offsetWidth, sheight: card.offsetHeight, width, height,
        });
        surface.stats.uploads++;
      }
      const time = state.motion ? performance.now() / 1000 : 0;
      const matrix = specimenMatrix(surface.size.cssWidth, surface.size.cssHeight, card.offsetWidth, card.offsetHeight, time, state.motion);
      gl.viewport(0, 0, surface.canvas.width, surface.canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniformMatrix4fv(uniforms.geometry, false, new Float32Array(matrix.toFloat32Array()));
      gl.uniform2f(uniforms.elementSize, card.offsetWidth, card.offsetHeight);
      gl.uniform2f(uniforms.viewport, surface.size.cssWidth, surface.size.cssHeight);
      gl.uniform1f(uniforms.time, time);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      surface.canvas.updateElementGeometry(card, { canvasTransform: matrix });
    },
    dispose() {
      surface.canvas.removeEventListener('webglcontextlost', lost);
      gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteProgram(program);
    },
  };
  surface.activate(renderer);
}
