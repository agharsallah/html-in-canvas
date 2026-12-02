import { el } from '../hic/dom';
import { centeredOrigin, placedMatrix } from '../hic/matrix';
import { elementGridSize, releaseToStage } from '../hic/measure';
import { createPaintLoop, elementChanged, listenPaint, requestPaint } from '../hic/paint';
import { prefersReducedMotion } from '../hic/support';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import { asDrawable, type DrawableGL } from '../hic/types';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

const VERT = `#version 300 es
in vec2 aPos;
uniform mat4 uCss;
uniform vec2 uViewport;
uniform vec2 uEl;
out vec2 vUv;
void main() {
  vec4 css = uCss * vec4(aPos, 0.0, 1.0);
  float x = (css.x / css.w) / uViewport.x * 2.0 - 1.0;
  float y = 1.0 - (css.y / css.w) / uViewport.y * 2.0;
  gl_Position = vec4(x, y, 0.0, 1.0);
  vUv = vec2(aPos.x / uEl.x, aPos.y / uEl.y);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uTime;
uniform float uSheen;
uniform vec3 uTint;
uniform float uAlpha;
out vec4 outColor;
void main() {
  vec4 tex = texture(uTex, vUv);
  float sweep = fract(uTime * 0.04);
  float band = 1.0 - abs(vUv.x * 0.65 + vUv.y * 0.35 - sweep * 1.35);
  float sheen = smoothstep(0.82, 1.0, band) * uSheen;
  vec3 glass = tex.rgb + vec3(0.93, 0.98, 0.96) * sheen * 0.35;
  outColor = vec4(glass * uTint, tex.a * uAlpha);
}`;

function noticeParagraph(body: string): HTMLParagraphElement {
  const paragraph = el('p');
  const marker = 'مرسى';
  const at = body.indexOf(marker);
  if (at < 0) {
    paragraph.textContent = body;
    return paragraph;
  }
  paragraph.append(body.slice(0, at), el('bdi', { lang: 'ar' }, marker), body.slice(at + marker.length));
  return paragraph;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Could not create a shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'Shader failed';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function upload(gl: DrawableGL, texture: WebGLTexture, element: HTMLElement, width: number, height: number): void {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  // v = 0 is the top of the quad. Leave the snapshot's first row as the element's top edge.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const config = {
    sx: 0,
    sy: 0,
    swidth: element.offsetWidth,
    sheight: element.offsetHeight,
    width,
    height,
  };
  if (typeof gl.texElementSubImage2D === 'function') {
    gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, element, config);
    return;
  }
  const legacy = gl.texElementImage2D;
  if (typeof legacy !== 'function') throw new Error('No element texture upload');
  if (legacy.length <= 3) legacy.call(gl, gl.TEXTURE_2D, gl.RGBA8, element);
  else legacy.call(gl, gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, element);
}

export const glassPlate: Plate = {
  id: 'glass',
  nav: 'Glass',
  layout: 'stack',
  tone: 'deep',
  mount(section, { brand, supported }) {
    const { stage, meta } = slots(section);
    const notice = brand.notice;
    const frontButton = el('button', { class: 'ql-button', type: 'button' }, notice.flip);
    const backButton = el('button', { class: 'ql-button', type: 'button' }, notice.back);
    const front = el(
      'article',
      { id: 'notice-front', class: 'ql-notice', drawable: '' },
      el('p', { class: 'ql-ticket-kicker' }, notice.kicker),
      el('h3', undefined, notice.title),
      noticeParagraph(notice.body),
      frontButton,
    );
    const back = el(
      'article',
      { id: 'notice-back', class: 'ql-notice', drawable: '' },
      el('p', { class: 'ql-ticket-kicker' }, notice.backKicker),
      el('h3', undefined, notice.backTitle),
      el('p', undefined, notice.backBody),
      backButton,
    );
    back.inert = true;
    stage.append(front, back);
    const state = el('p', { class: 'ql-quiet' }, 'The public forecast is on the glass.');
    meta.append(state);

    const canvas = hostCanvas(stage, supported, 'ql-canvas-glass');
    if (!canvas) {
      const show = (crew: boolean) => {
        front.hidden = crew;
        back.hidden = !crew;
        front.inert = crew;
        back.inert = !crew;
        state.textContent = crew ? 'Crew notes are showing.' : 'The public forecast is showing.';
      };
      frontButton.addEventListener('click', () => show(true));
      backButton.addEventListener('click', () => show(false));
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !back.hidden) show(false);
      };
      section.addEventListener('keydown', onKey);
      return () => section.removeEventListener('keydown', onKey);
    }

    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, premultipliedAlpha: false }) as DrawableGL | null;
    if (!gl) {
      releaseToStage(canvas, stage);
      state.textContent = 'WebGL2 is unavailable, so the notice stays HTML.';
      return () => {};
    }

    let program: WebGLProgram;
    try {
      program = gl.createProgram()!;
      gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Link failed');
    } catch (error) {
      releaseToStage(canvas, stage);
      state.textContent = error instanceof Error ? error.message : 'The glass shader failed.';
      return () => {};
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.DYNAMIC_DRAW);
    const pos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const frontTex = gl.createTexture()!;
    const backTex = gl.createTexture()!;
    const host = asDrawable(canvas);
    let size: CanvasSize | null = null;
    let face: HTMLElement = front;
    let needsUpload = true;
    let texW = 0;
    let texH = 0;
    const started = performance.now();
    const reduced = prefersReducedMotion();
    let onScreen = true;
    const loop = createPaintLoop(host, 34, () => onScreen && !reduced && document.visibilityState === 'visible');

    const show = (next: HTMLElement) => {
      face = next;
      front.inert = next !== front;
      back.inert = next !== back;
      host.clearElementGeometry?.(next === front ? back : front);
      needsUpload = true;
      state.textContent = next === back ? 'Crew notes are on the glass. Escape hangs them back.' : 'The public forecast is on the glass.';
      if (next === back) backButton.focus();
      else frontButton.focus();
      requestPaint(canvas);
    };
    frontButton.addEventListener('click', () => show(back));
    backButton.addEventListener('click', () => show(front));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && face === back) {
        event.preventDefault();
        show(front);
      }
    };
    section.addEventListener('keydown', onKey);

    const drawFace = (element: HTMLElement, texture: WebGLTexture, matrix: DOMMatrix) => {
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, width, 0, 0, height, width, height]), gl.DYNAMIC_DRAW);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uCss'), false, matrix.toFloat32Array());
      gl.uniform2f(gl.getUniformLocation(program, 'uEl'), width, height);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    const unlisten = listenPaint(canvas, (changed) => {
      if (!size) return;
      const element = face;
      const grid = elementGridSize(canvas, element, size.scaleX, size.scaleY);
      const width = Math.max(1, Math.ceil(grid.width));
      const height = Math.max(1, Math.ceil(grid.height));
      if (width !== texW || height !== texH) needsUpload = true;
      if (needsUpload || elementChanged(changed, element)) {
        try {
          upload(gl, element === front ? frontTex : backTex, element, width, height);
          texW = width;
          texH = height;
          needsUpload = false;
        } catch {
          needsUpload = true;
        }
      }
      const origin = centeredOrigin(size.css, { width: element.offsetWidth, height: element.offsetHeight });
      const matrix = placedMatrix(origin.x, origin.y, reduced ? 0 : -7, element.offsetWidth, element.offsetHeight);
      const shadow = DOMMatrix.fromMatrix(matrix).translate(14, 18);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.055, 0.227, 0.29, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.uniform2f(gl.getUniformLocation(program, 'uViewport'), size.css.width, size.css.height);
      gl.uniform1f(gl.getUniformLocation(program, 'uTime'), (performance.now() - started) / 1000);
      gl.uniform1f(gl.getUniformLocation(program, 'uSheen'), 0);
      gl.uniform3f(gl.getUniformLocation(program, 'uTint'), 0.05, 0.1, 0.12);
      gl.uniform1f(gl.getUniformLocation(program, 'uAlpha'), 0.55);
      drawFace(element, element === front ? frontTex : backTex, shadow);
      gl.uniform1f(gl.getUniformLocation(program, 'uSheen'), reduced ? 0 : 1);
      gl.uniform3f(gl.getUniformLocation(program, 'uTint'), 1, 1, 1);
      gl.uniform1f(gl.getUniformLocation(program, 'uAlpha'), 1);
      drawFace(element, element === front ? frontTex : backTex, matrix);
      host.updateElementGeometry?.(element, { canvasTransform: matrix });
      loop.afterFrame();
    });

    const io = new IntersectionObserver(([entry]) => {
      onScreen = !!entry?.isIntersecting;
      if (onScreen) requestPaint(canvas);
    });
    io.observe(canvas);
    const stopSize = observeCanvasSize(canvas, (next) => {
      size = next;
      needsUpload = true;
      requestPaint(canvas);
    });
    requestPaint(canvas);

    return () => {
      loop.stop();
      unlisten();
      stopSize();
      io.disconnect();
      section.removeEventListener('keydown', onKey);
      gl.deleteTexture(frontTex);
      gl.deleteTexture(backTex);
      gl.deleteProgram(program);
    };
  },
};
