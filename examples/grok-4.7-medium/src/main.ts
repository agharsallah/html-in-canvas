import '@fontsource/besley/400.css';
import '@fontsource/besley/600.css';
import '@fontsource/besley/700.css';
import '@fontsource/literata/400.css';
import '@fontsource/literata/600.css';
import './styles.css';
import { applyBrand, brand } from './brand';
import { plainRequested, supportsHtmlInCanvas } from './hic/support';
import { createSession } from './session';
import { mountShell } from './shell';

async function boot(): Promise<void> {
  applyBrand(brand);
  if (document.fonts?.ready) await document.fonts.ready;
  const supported = supportsHtmlInCanvas() && !plainRequested();
  document.body.dataset.drawing = supported ? 'canvas' : 'html';
  document.title = `${brand.name} · ${brand.harbour}`;
  const app = document.querySelector('#app');
  if (!(app instanceof HTMLElement)) return;
  mountShell(app, {
    brand,
    supported,
    session: createSession(),
    registry: { slipCanvas: null },
  });
}

void boot();
