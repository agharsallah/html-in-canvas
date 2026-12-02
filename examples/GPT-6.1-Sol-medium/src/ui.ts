import { content as c, specimen, state } from './content';
import { arrow, plantArt, sunArt } from './art';

export function escape(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}
export function sectionHead(id: string, eyebrow: string, lines: string[], description: string): string {
  return `<div class="section-copy"><p class="eyebrow">${escape(eyebrow)}</p><h2 id="${id}">${lines.map(escape).join('<br>')}</h2><p class="description">${escape(description)}</p></div>`;
}
export function specimenMarkup(): string {
  const s = specimen();
  return `<article class="specimen-card" id="specimen-card" drawable>
    <div class="card-top mono"><span>${escape(c.hero.collection)}</span><span data-specimen="number">${s.number}</span></div>
    <div class="specimen-art">${plantArt(state.specimen)}</div>
    <div class="specimen-info"><p class="mono">${escape(c.hero.muse)}</p><h3 data-specimen="name">${s.name}</h3><p class="latin" data-specimen="latin">${s.latin}</p>
    <div class="specimen-bottom"><span class="mono" data-specimen="family">${s.family}</span><button class="round-button" data-action="next" aria-label="Next specimen">${arrow}</button></div></div>
  </article>`;
}
export function fieldMarkup(): string {
  return `<article class="field-sheet" id="field-sheet" drawable>
    <div class="sheet-top mono"><span>${escape(c.notes.label)}</span><span>${escape(c.notes.invitation)}</span></div>
    <h3 id="sheet-title">${escape(state.title)}</h3>
    <div class="sheet-art">${plantArt(state.specimen)}</div>
    <div class="sheet-stamp-anchor"><span class="sheet-stamp" id="sheet-stamp" drawable><button data-action="stamp" aria-label="${escape(c.notes.stamp)} — move the field sheet stamp"><span>${escape(c.notes.stamp)}</span>${sunArt}</button></span></div>
    <div class="sheet-weather"><canvas id="weather-canvas" class="weather-canvas" aria-label="Live sunlight reading"><div id="weather-reading" class="weather-reading" drawable><span aria-hidden="true">☀</span><span id="weather-value">${state.light}% LIGHT</span></div></canvas></div>
    <p class="sheet-note">${escape(c.notes.aside)}</p>
    <div class="sheet-bottom mono"><span data-specimen="latin">${specimen().latin}</span><span>${escape(c.notes.season)} ↗</span></div>
  </article>`;
}
export function lightMarkup(): string {
  return `<form class="light-card" id="light-card" drawable>
    <div class="mono light-top"><span>${escape(c.light.labelTop)}</span><span>${escape(c.light.local)}</span></div>
    <div class="light-symbol">${sunArt}</div><h3>${escape(c.light.panelTitle)}</h3>
    <div class="light-reading"><output id="light-value" for="sunlight">${state.light}</output><span>%</span></div>
    <label for="sunlight">${escape(c.light.label)}</label><input id="sunlight" type="range" min="0" max="100" value="${state.light}">
    <div class="range-labels mono"><span>${escape(c.light.shadeLabel)}</span><span>${escape(c.light.sunLabel)}</span></div>
    <button class="button light-save" type="submit">${escape(c.light.button)} ${arrow}</button>
    <p class="light-result" id="light-result" role="status">${escape(c.light.indirect)}</p>
  </form>`;
}
export function postcardMarkup(): string {
  return `<article class="postcard" id="postcard" drawable>
    <div class="postcard-top mono"><span>${escape(c.brand.toUpperCase())} / ${escape(c.postcard.label)}</span><span>${escape(c.postcard.edition)}</span></div>
    <div class="postcard-body"><div class="postcard-art">${plantArt(state.specimen)}</div><h3>${escape(c.postcard.message).replace('\n', '<br>')}</h3></div>
    <div class="postcard-bottom"><label for="keeper">${escape(c.postcard.nameLabel)}</label><input id="keeper" maxlength="40" value="${escape(state.name)}" autocomplete="off" spellcheck="false"></div>
    <div class="postage" aria-hidden="true">${sunArt}<span id="postage-value">${state.light}%</span></div>
  </article>`;
}
export function renderPage(): string {
  return `<a class="skip-link" href="#main">Skip to the garden</a>
  <header class="header"><a class="wordmark" href="#" aria-label="${escape(c.brand)} home">${escape(c.brand)}<span class="logo-flower" aria-hidden="true">✳</span></a>
    <nav aria-label="Main navigation">${c.nav.map((label, i) => `<a href="#${['studio', 'notes', 'light', 'keep'][i]}">${escape(label)}</a>`).join('')}</nav>
    <a class="header-cta" href="#keep">${escape(c.hero.takeaway)} ${arrow}</a>
  </header>
  <main id="main"><section class="hero" id="studio" aria-labelledby="hero-title">
    <div class="hero-copy"><p class="eyebrow">${escape(c.hero.eyebrow)}</p><h1 id="hero-title">${escape(c.hero.lines[0]!)}<br><span>${escape(c.hero.lines[1]!)}</span></h1><p class="hero-description">${escape(c.hero.description)}</p>
    <a class="button primary" href="#notes">${escape(c.hero.cta)} <span aria-hidden="true">↓</span></a>
    <div class="hero-meta"><span class="status-dot"></span><span id="mode-label" class="mono">${c.ui.fallback}</span><button class="text-button" id="open-inspector">${escape(c.ui.inspector)} ${arrow}</button></div></div>
    <div class="hero-garden"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="orbit orbit-three"></div>
      <span class="garden-coordinate mono coordinate-one">${escape(c.hero.coordinate)}</span><span class="garden-coordinate mono coordinate-two">SPECIMEN / 001</span>
      <div class="garden-tag mono">${escape(c.hero.gardenTag).replace('\n', '<br>')}</div><div class="garden-star" aria-hidden="true">✳</div>
      <div class="surface hero-surface" data-surface="webgl"><canvas id="hero-canvas" class="surface-canvas"></canvas><div class="surface-fallback">${specimenMarkup()}</div></div>
      <div class="annotation">${escape(c.hero.annotation).replace('\n', '<br>')}<span aria-hidden="true">⤴</span></div>
      <div class="specimen-tabs" role="group" aria-label="Choose a specimen">${c.specimens.map((s, i) => `<button data-species="${i}" aria-pressed="${i === 0}"><span class="species-dot" style="--dot:${s.color}"></span>${s.name}</button>`).join('')}</div>
    </div><div class="hero-foot mono"><span>${escape(c.hero.footnote)}</span><span>${escape(c.hero.scroll)} ↓</span></div>
  </section>
  <div class="manifesto-strip" aria-label="Real HTML, living pixels, native interaction, no screenshots">${c.strip.map(t => `<span>${escape(t)}</span><span aria-hidden="true">✳</span>`).join('')}</div>
  <section class="section notes-section" id="notes" aria-labelledby="notes-title">
    ${sectionHead('notes-title', c.notes.eyebrow, c.notes.title, c.notes.description)}
    <div class="notes-layout"><div class="surface field-surface" data-surface="2d"><canvas id="field-canvas" class="surface-canvas"></canvas><div class="surface-fallback">${fieldMarkup()}</div></div>
    <div class="notes-controls"><span class="label-chip mono">${escape(c.notes.experiment)}</span><label for="field-title">${escape(c.notes.inputLabel)}</label><input id="field-title" maxlength="32" value="${escape(state.title)}"><p>${escape(c.notes.hint)}</p>
      <button class="button secondary" data-action="stamp">${escape(c.notes.button)} ${arrow}</button><button class="text-button inspect-toggle" data-action="inspect" aria-pressed="false">${escape(c.notes.crop)} <span aria-hidden="true">⌕</span></button>
      <div class="process-note"><span class="process-number">2D</span><p>${escape(c.notes.process)}</p></div>
    </div></div><div class="section-caption mono"><span>${escape(c.notes.caption)}</span><span class="surface-status" data-status="2d">HTML EDITION</span></div>
  </section>
  <section class="section light-section" id="light" aria-labelledby="light-title">
    ${sectionHead('light-title', c.light.eyebrow, c.light.title, c.light.description)}
    <div class="light-layout"><div class="light-illustration" aria-hidden="true"><div class="light-disc"></div><div class="light-beam beam-one"></div><div class="light-beam beam-two"></div><div class="light-beam beam-three"></div><div class="light-plant">${plantArt(2)}</div><span class="mono light-art-label">${escape(c.light.artLabel).replace('\n', '<br>')}</span></div>
    <div class="surface light-surface" data-surface="webgpu"><canvas id="light-canvas" class="surface-canvas"></canvas><div class="surface-fallback">${lightMarkup()}</div></div></div>
    <div class="section-caption mono"><span>${escape(c.light.summary)}</span><span class="surface-status" data-status="webgpu">HTML EDITION</span></div>
  </section>
  <section class="section keep-section" id="keep" aria-labelledby="keep-title">
    ${sectionHead('keep-title', c.postcard.eyebrow, c.postcard.title, c.postcard.description)}
    <div class="keep-layout"><div class="surface worker-surface" data-surface="worker"><canvas id="worker-canvas" class="surface-canvas"></canvas><div class="surface-fallback">${postcardMarkup()}</div></div>
    <div class="keep-controls"><span class="label-chip mono">${escape(c.postcard.chip)}</span><p>${escape(c.postcard.instruction)}</p><button class="button primary" id="download">${escape(c.postcard.button)} <span aria-hidden="true">↓</span></button><p class="small">${escape(c.postcard.note)}</p><div class="process-note"><span class="process-number">↗</span><p>${escape(c.postcard.process)}</p></div></div></div>
    <div class="section-caption mono"><span>${escape(c.postcard.caption)}</span><span class="surface-status" data-status="worker">HTML EDITION</span></div>
  </section>
  <section class="closing"><p class="eyebrow">${escape(c.tagline)}</p><h2>${escape(c.footer.title)}</h2><a href="mailto:${escape(c.email)}" class="button primary">${escape(c.footer.cta)} ${arrow}</a><p>${escape(c.footer.description)}</p><div class="closing-flower" aria-hidden="true">✳</div></section>
  </main>
  <footer class="footer"><a class="wordmark" href="#">${escape(c.brand)}<span aria-hidden="true">✳</span></a><p>${escape(c.footer.credit)}</p><div class="footer-controls"><button id="motion-toggle" aria-pressed="${state.motion}">${c.ui.motion} <span>${state.motion ? 'on' : 'off'}</span></button><button id="html-toggle" aria-pressed="false">${c.ui.html}</button></div><a href="https://github.com/WICG/html-in-canvas" target="_blank" rel="noreferrer">Built on WICG HTML-in-Canvas ${arrow}</a></footer>
  <div id="announcement" class="announcement" role="status" aria-live="polite"></div>
  <dialog id="inspector" aria-labelledby="inspector-title"><div class="inspector-head"><span class="eyebrow">THE ENGINE ROOM</span><button id="close-inspector" class="round-button" aria-label="Close inspector">×</button></div><h2 id="inspector-title">Under the surface.</h2><p id="support-note">${c.ui.fallbackNote}</p><div id="diagnostics"></div><details><summary>What is actually happening?</summary><p><code>paint</code> delivers the latest snapshots. GPU uploads only follow <code>changedElements</code>. Geometry is in CSS pixels; drawing is in canvas-grid pixels. The worker transfers <code>ElementImage</code> handles, never DOM nodes.</p><p>Snapshots obey read-back-allowed rendering: cross-origin content, visited styles, spellcheck markers, autofill previews, OS themes, subpixel AA, media controls and IME UI are excluded. Carets, controls, scrollbars, selection, find-in-page and forced colors can appear. All assets here are same-origin.</p><p>Auto-updating canvas and synchronous threaded effects are future proposals, not APIs this page pretends to implement. Legacy <code>texElementImage2D</code> / <code>copyElementImageToTexture</code> are not the current API.</p></details><button class="button secondary" id="geometry-toggle" aria-pressed="false">Show live hit regions</button><p class="small">Green outlines come from <code>getElementTransform()</code>, not guessed overlay coordinates.</p></dialog>
  <div id="geometry-overlay" aria-hidden="true"></div>`;
}
