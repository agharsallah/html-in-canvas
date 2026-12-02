import { brand } from '../brand';
import { content } from '../content';

/**
 * 06 Care & fallback — a11y, focus, detection, degraded paper.
 * Also fills brand/content single-source bindings and the paper fallback.
 */
export function initCare(): { supported: boolean } {
  document.getElementById('brandName')!.textContent = brand.name;
  document.getElementById('brandFoot')!.textContent = brand.name;
  document.getElementById('orgFoot')!.textContent = brand.org;
  document.getElementById('seasonFoot')!.textContent = brand.season;
  document.getElementById('heroKicker')!.textContent = content.hero.kicker;
  document.getElementById('heroTitle')!.textContent = content.hero.title;
  document.getElementById('heroLede')!.textContent = content.hero.lede;
  document.getElementById('ctaPrimary')!.textContent = content.hero.ctaPrimary;
  document.getElementById('ctaSecondary')!.textContent = content.hero.ctaSecondary;
  const contact = document.getElementById('contactFoot') as HTMLAnchorElement | null;
  if (contact) { contact.textContent = brand.contact; contact.href = `mailto:${brand.contact}`; }

  const fair = document.getElementById('fairList');
  if (fair) {
    fair.innerHTML = '';
    for (const e of content.events) {
      const row = document.createElement('div');
      row.innerHTML = `<dt>${e.time}</dt><dd style="margin:0">${e.title}</dd><dd style="margin:0;opacity:.7">${e.where}</dd>`;
      const wrap = document.createElement('dl');
      wrap.style.cssText = 'display:contents';
      void wrap;
      fair.appendChild(row);
    }
  }

  const probe = document.createElement('canvas');
  probe.setAttribute('content', 'drawable');
  const ctx2d = probe.getContext('2d') as unknown as Record<string, unknown> | null;
  const has2d = !!ctx2d && typeof ctx2d['drawElementImage'] === 'function';
  const hasCap = typeof (probe as unknown as Record<string, unknown>)['captureElementImage'] === 'function';
  const hasGlUp = (() => {
    try {
      // A canvas hosts one context type: probe WebGL on its own canvas,
      // since `probe` above already holds a 2D context (which would force null).
      const g = document.createElement('canvas').getContext('webgl2') as unknown as Record<string, unknown> | null;
      return !!g && typeof g?.['texElementSubImage2D'] === 'function';
    } catch { return false; }
  })();
  const hasGpu = typeof (navigator as Navigator & { gpu?: unknown }).gpu !== 'undefined';

  const dot = document.getElementById('supportDot');
  const label = document.getElementById('supportLabel');
  if (has2d) { dot?.classList.add('ok'); label!.textContent = 'HTML-in-Canvas ready (Chrome 157+)'; }
  else { dot?.classList.add('no'); label!.textContent = 'No element drawing — paper fallback active'; }

  const list = document.getElementById('supportList');
  const rows: Array<[string, boolean]> = [
    ['content="drawable" + drawable opt-in', true],
    ['2D drawElementImage (all 4 overloads)', has2d],
    ['paint / requestPaint / changedElements', has2d],
    ['captureElementImage + worker transfer', hasCap],
    ['WebGL texElementSubImage2D', hasGlUp],
    ['WebGPU drawElementImageToTexture', hasGpu],
    ['updateElementGeometry / clip / hit order', has2d || hasGlUp],
  ];
  if (list) list.innerHTML = rows.map(([t, ok]) => `<li>${ok ? '✓' : '○'} ${t}</li>`).join('');

  const fallback = document.getElementById('paperFallback');
  const mirror = document.getElementById('paperMirror');
  const showPaper = (on: boolean) => {
    if (fallback) fallback.hidden = !on;
    if (on && mirror && !mirror.children.length) {
      for (const p of content.packets) {
        const d = document.createElement('div');
        d.className = 'packet';
        d.innerHTML = `<div class="swatch" style="background:${p.tint}"></div><div class="pbody"><h4>${p.name}</h4><p class="latin">${p.latin}</p><p>${p.blurb}</p><div class="meta"><span>${p.sow}</span><span>${p.price}</span></div></div>`;
        mirror.appendChild(d);
      }
    }
    document.body.classList.toggle('paper-only', on);
  };
  if (!has2d) showPaper(true);

  const name = document.getElementById('careName') as HTMLInputElement | null;
  const careReadout = document.getElementById('careReadout');
  document.getElementById('focusBtn')?.addEventListener('click', () => {
    name?.focus();
    if (careReadout) careReadout.textContent = `Focus is on “${name?.value ?? ''}” — caret blinks inside the snapshot (painted, not sensitive). Canvas art would use drawFocusIfNeeded for its own ring.`;
  });
  const paperBtn = document.getElementById('paperBtn');
  paperBtn?.addEventListener('click', () => {
    const show = fallback?.hidden ?? false ? true : false;
    showPaper(show);
    paperBtn.setAttribute('aria-pressed', String(show));
    if (careReadout) careReadout.textContent = show ? 'Paper fallback forced on — same HTML, no canvas.' : 'Paper fallback off.';
  });

  return { supported: has2d };
}
