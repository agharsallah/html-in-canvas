import './style.css';
import { content, specimen, state } from './content';
import { plantArt } from './art';
import { escape, renderPage } from './ui';
import { announce, diagnostics, nativeAvailable, refreshDiagnostics, requestAll, Surface, surfaces, updateStatus } from './runtime';
import { initTwoD } from './two-d';
import { initWebGL } from './webgl';
import { initWebGPU } from './webgpu';
import { exportWorker, initWorker } from './worker';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = renderPage();
document.title = `${content.brand} — ${content.tagline}`;
document.querySelector<HTMLMetaElement>('meta[name=description]')!.content = content.description;
for (const [name, value] of Object.entries(content.colors)) document.documentElement.style.setProperty(`--${name}`, value);
const inspector = document.querySelector<HTMLDialogElement>('#inspector')!;
const forceHtml = new URLSearchParams(location.search).has('html');
document.body.classList.toggle('html-mode', forceHtml);
document.querySelector('#html-toggle')!.setAttribute('aria-pressed', String(forceHtml));
document.querySelector('#html-toggle')!.textContent = forceHtml ? 'Try canvas edition' : content.ui.html;
document.body.classList.toggle('motion-off', !state.motion);
let showGeometry = false;
let lastOpen: HTMLElement | null = null;
function syncSpecimen(): void {
  const data = specimen();
  document.querySelectorAll<HTMLElement>('[data-specimen]').forEach(node => {
    const key = node.dataset.specimen as keyof typeof data;
    node.textContent = String(data[key]);
  });
  document.querySelectorAll('.specimen-art,.sheet-art,.postcard-art').forEach(node => { node.innerHTML = plantArt(state.specimen) });
  document.querySelectorAll<HTMLElement>('[data-species]').forEach(node => node.setAttribute('aria-pressed', String(Number(node.dataset.species) === state.specimen)));
  document.querySelector('.coordinate-two')!.textContent = `SPECIMEN / ${data.number}`;
  state.saved = false;
  syncLight();
  requestAll();
}
function syncLight(): void {
  document.querySelector('#light-value')!.textContent = String(state.light);
  document.querySelector('#weather-value')!.textContent = `${state.light}% LIGHT`;
  document.querySelector('#light-result')!.textContent = state.saved ? content.light.saved :
    state.light < 35 ? content.light.shade : state.light > 80 ? content.light.full : content.light.indirect;
  document.querySelector('.light-section')!.setAttribute('data-saved', String(state.saved));
  const badge = document.querySelector<HTMLElement>('.postage')!;
  badge.style.visibility = state.saved || surfaces.find(s => s.kind === 'worker')?.active ? 'visible' : 'hidden';
  badge.title = state.saved ? `${state.light}% sunlight` : '';
  document.querySelector('#postage-value')!.textContent = `${state.light}%`;
  document.querySelector<HTMLElement>('.light-disc')!.style.opacity = String(.35 + state.light / 155);
  requestAll();
  surfaces.find(surface => surface.kind === 'worker')?.request(true);
}
document.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>('button');
  if (!button) return;
  if (button.dataset.species !== undefined) { state.specimen = Number(button.dataset.species); syncSpecimen() }
  if (button.dataset.action === 'next') { state.specimen = (state.specimen + 1) % content.specimens.length; syncSpecimen() }
  if (button.dataset.action === 'stamp') {
    state.stampMoved = !state.stampMoved;
    const stamp = document.querySelector<HTMLElement>('#sheet-stamp')!;
    const anchor = document.querySelector<HTMLElement>('.sheet-stamp-anchor')!;
    anchor.style.top = state.stampMoved ? '267px' : '172px';
    anchor.style.left = state.stampMoved ? '26px' : '';
    anchor.style.right = state.stampMoved ? 'auto' : '25px';
    stamp.querySelector('button')!.setAttribute('aria-pressed', String(state.stampMoved));
    requestAll();
  }
  if (button.dataset.action === 'inspect') {
    state.inspect = !state.inspect;
    button.setAttribute('aria-pressed', String(state.inspect));
    if (!surfaces.find(s => s.kind === '2d')?.active) {
      document.querySelector<HTMLElement>('.field-sheet')!.style.boxShadow = state.inspect ? '0 0 0 3px var(--blue)' : '';
      announce(state.inspect ? 'HTML edition: the full editable sheet is already visible. Canvas magnification needs HTML-in-Canvas.' : 'Detail inspection closed.');
    }
    requestAll();
  }
});
document.querySelector<HTMLInputElement>('#field-title')!.addEventListener('input', event => {
  state.title = (event.target as HTMLInputElement).value;
  document.querySelector('#sheet-title')!.textContent = state.title;
});
document.querySelector<HTMLInputElement>('#sunlight')!.addEventListener('input', event => {
  state.light = Number((event.target as HTMLInputElement).value);
  state.saved = false;
  syncLight();
});
document.querySelector('#light-card')!.addEventListener('submit', event => {
  event.preventDefault();
  state.saved = true;
  syncLight();
  announce(`Saved ${state.light}% sunlight for your ${specimen().name.toLowerCase()}.`);
});
document.querySelector<HTMLInputElement>('#keeper')!.addEventListener('input', event => { state.name = (event.target as HTMLInputElement).value });
document.querySelector('#motion-toggle')!.addEventListener('click', event => {
  state.motion = !state.motion;
  const button = event.currentTarget as HTMLButtonElement;
  button.setAttribute('aria-pressed', String(state.motion));
  button.querySelector('span')!.textContent = state.motion ? 'on' : 'off';
  document.body.classList.toggle('motion-off', !state.motion);
  requestAll();
});
document.querySelector('#html-toggle')!.addEventListener('click', () => {
  const url = new URL(location.href);
  if (forceHtml) url.searchParams.delete('html'); else url.searchParams.set('html', '');
  location.assign(url);
});
function openInspector(): void {
  lastOpen = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  refreshDiagnostics(); inspector.showModal();
}
document.querySelector('#open-inspector')!.addEventListener('click', openInspector);
document.querySelector('#close-inspector')!.addEventListener('click', () => inspector.close());
inspector.addEventListener('close', () => lastOpen?.focus());
document.querySelector('#geometry-toggle')!.addEventListener('click', event => {
  showGeometry = !showGeometry;
  (event.currentTarget as HTMLButtonElement).setAttribute('aria-pressed', String(showGeometry));
  inspector.close();
  if (!surfaces.some(s => s.active)) announce('Live hit-region inspection needs the native API. This edition uses ordinary HTML layout.');
  else announce(showGeometry ? 'Native hit regions shown. Open the inspector to hide them.' : 'Hit regions hidden.');
  drawGeometry();
});
function drawGeometry(): void {
  const overlay = document.querySelector('#geometry-overlay')!;
  overlay.replaceChildren();
  if (!showGeometry) return;
  for (const surface of surfaces.filter(s => s.active && s.visible)) {
    const canvasRect = surface.canvas.getBoundingClientRect();
    const drawables = surface.canvas.querySelectorAll<HTMLElement>('[drawable]');
    for (const element of drawables) {
      if (element.inert || element.closest('[inert]') || element.closest('canvas') !== surface.canvas) continue;
      const matrix = surface.canvas.getElementTransform(element);
      const box = document.createElement('div');
      box.className = 'geometry-box';
      box.style.width = `${element.offsetWidth}px`; box.style.height = `${element.offsetHeight}px`;
      box.style.left = `${canvasRect.left + scrollX}px`; box.style.top = `${canvasRect.top + scrollY}px`;
      box.style.transform = matrix.toString();
      const label = document.createElement('span');
      label.className = 'geometry-label'; label.textContent = `${element.id} / CSS px`;
      box.append(label); overlay.append(box);
    }
  }
}
function downloadBlob(blob: Blob, extension: string): void {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = `${content.brand}-postcard.${extension}`; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function fallbackPostcard(): Blob {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="630" viewBox="0 0 480 315">
    <rect width="480" height="315" fill="${content.colors.lime}"/>
    <text x="24" y="27" font-family="monospace" font-size="8" fill="${content.colors.green}">${escape(content.brand.toUpperCase())} / ${escape(content.postcard.label)}</text>
    <svg x="20" y="45" width="155" height="185">${plantArt(state.specimen).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>
    <g font-family="sans-serif" fill="${content.colors.green}"><text x="184" y="123" font-size="28">${escape(content.postcard.message.split('\n')[0]!)}</text><text x="184" y="158" font-size="19">${escape(content.postcard.message.split('\n')[1]!)}</text><text x="24" y="252" font-size="9">${escape(content.postcard.nameLabel.toUpperCase())}</text><text x="24" y="279" font-size="17">${escape(state.name)}</text>${state.saved ? `<text x="390" y="279" font-size="11">${state.light}% ☀</text>` : ''}</g></svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}
document.querySelector('#download')!.addEventListener('click', async event => {
  const button = event.currentTarget as HTMLButtonElement;
  button.disabled = true;
  try {
    if (exportWorker) {
      const blob = await exportWorker();
      downloadBlob(blob, 'png'); announce('Your live canvas postcard is ready. Keep growing.');
    } else {
      downloadBlob(fallbackPostcard(), 'svg');
      announce('Downloaded an editable SVG postcard. Live canvas PNG export needs the worker API.');
    }
  } catch (error) {
    announce(`Export failed: ${error instanceof Error ? error.message : String(error)}`);
    console.error('[Fieldwork:export]', error);
  } finally { button.disabled = false }
});

await document.fonts.ready;
const hero = new Surface('webgl', 'hero-canvas');
const sheet = new Surface('2d', 'field-canvas');
const light = new Surface('webgpu', 'light-canvas');
const worker = new Surface('worker', 'worker-canvas');
initWebGL(hero);
initTwoD(sheet);
await Promise.all([
  initWebGPU(light).catch(error => light.fail(error instanceof Error ? error.message : String(error))),
  initWorker(worker).catch(error => worker.fail(error instanceof Error ? error.message : String(error))),
]);
syncLight();
updateStatus();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
reducedMotion.addEventListener('change', () => {
  state.motion = !reducedMotion.matches;
  document.body.classList.toggle('motion-off', !state.motion);
  const button = document.querySelector('#motion-toggle')!;
  button.setAttribute('aria-pressed', String(state.motion));
  button.querySelector('span')!.textContent = state.motion ? 'on' : 'off';
  requestAll();
});
matchMedia('(forced-colors: active)').addEventListener('change', event => {
  if (event.matches) surfaces.filter(s => s.active).forEach(s => s.restore());
});
window.setInterval(() => {
  if (inspector.open) refreshDiagnostics();
  if (showGeometry && !document.hidden) drawGeometry();
}, 250);
window.addEventListener('pagehide', () => surfaces.filter(s => s.active).forEach(s => s.restore()));

declare global {
  interface Window {
    fieldwork: { nativeAvailable: boolean; diagnostics: typeof diagnostics; surfaces: typeof surfaces; state: typeof state };
  }
}
window.fieldwork = { nativeAvailable, diagnostics, surfaces, state };
