import type { Sailing } from '../brand';
import { sailingHeadline, statusCopy } from '../brand';
import { el } from '../hic/dom';
import { elementGridSize, drawable2d } from '../hic/measure';
import { listenPaint, requestPaint } from '../hic/paint';
import { prefersReducedMotion } from '../hic/support';
import { observeCanvasSize, type CanvasSize } from '../hic/sizing';
import type { DrawElementImageOptions } from '../hic/types';
import { hostCanvas, slots } from './stage';
import type { Plate } from './types';

const reasons: Record<string, string> = {
  clock: 'the clock',
  passenger: 'the passenger field',
  note: 'the crew note',
  now: 'the status word',
  pip: 'the berth light',
  manifest: 'the ticket',
  seal: 'the hold seal',
  chip: 'the route chip',
};

function reason(element: Element): string {
  return (element.id && reasons[element.id]) || element.tagName.toLowerCase();
}

export const slipPlate: Plate = {
  id: 'sailing',
  nav: 'Next sailing',
  layout: 'split',
  tone: 'mist',
  mount(section, ctx) {
    const { brand, session, supported, registry } = ctx;
    const { stage, controls, meta } = slots(section);
    const reduced = prefersReducedMotion();

    const clock = el('time', { id: 'clock' }, '');
    const dest = el('p', { class: 'ql-dest' }, '');
    const local = el('p', { class: 'ql-local' });
    const when = el('p', { class: 'ql-when' });
    const statusLead = el('span', undefined, '');
    const now = el('span', { id: 'now', class: 'ql-now', drawable: '' }, '');
    const pip = el('span', { id: 'pip', class: 'ql-pip', drawable: supported ? '' : undefined }, '');
    const berth = supported
      ? el('canvas', { id: 'berth', class: 'ql-berth' }, pip)
      : el('div', { id: 'berth', class: 'ql-berth ql-berth-plain' }, pip);
    const passenger = el('input', {
      id: 'passenger',
      class: 'ql-field',
      name: 'passenger',
      autocomplete: 'name',
      'aria-label': 'Passenger name',
    });
    const note = el('textarea', {
      id: 'note',
      class: 'ql-field',
      rows: '2',
      spellcheck: 'true',
      'aria-label': 'Note for the crew',
    });
    const manifest = el(
      'article',
      { id: 'manifest', class: 'ql-slip', drawable: '' },
      el('p', { class: 'ql-ticket-kicker' }, brand.harbour),
      dest,
      local,
      when,
      el('p', { class: 'ql-status' }, statusLead, document.createTextNode(' '), now),
      berth,
      el('label', { class: 'ql-label' }, el('span', undefined, 'Passenger'), passenger),
      el('label', { class: 'ql-label' }, el('span', undefined, 'Note for the crew'), note),
    );
    const seal = el('button', { id: 'seal', class: 'ql-seal', type: 'button', drawable: '' }, 'Hold a seat');
    const chip = el('button', { id: 'chip', class: 'ql-chip', type: 'button', drawable: '' }, '');
    const shown = el('p', { class: 'ql-cond-line' }, brand.conditions.shown);
    const conditions = el(
      'div',
      { id: 'conditions', class: 'ql-conditions', drawable: '', 'aria-hidden': 'true' },
      shown,
      el('p', { class: 'ql-cond-line' }, brand.conditions.rest),
    );
    stage.append(manifest, seal, chip, conditions);

    const cycle = el('button', { class: 'ql-button', type: 'button' }, 'Show the next sailing');
    const paintLog = el('p', { class: 'ql-quiet' }, '');
    const orderLog = el('p', { class: 'ql-quiet' }, '');
    controls.append(cycle);
    meta.append(paintLog, orderLog);

    const headline = section.querySelector('h1, h2');
    let sailing: Sailing = brand.sailings[0]!;

    const renderCopy = () => {
      sailing = brand.sailings[session.sailingIndex % brand.sailings.length]!;
      if (headline) headline.textContent = sailingHeadline(sailing);
      dest.textContent = sailing.destination;
      local.replaceChildren();
      if (sailing.local) {
        local.append('Posted locally as ');
        local.append(el('bdi', { lang: sailing.local.lang }, sailing.local.name));
      }
      when.replaceChildren(el('span', { class: 'ql-departs' }, sailing.departs), document.createTextNode(' · '), clock);
      const status = statusCopy(sailing.status);
      statusLead.textContent = status.lead;
      now.textContent = status.word;
      pip.textContent = `Berth ${sailing.berth} · ${sailing.vessel}`;
      pip.dataset.state = sailing.status;
      chip.textContent = `${sailing.departs} ${sailing.destination}`;
      const name = session.passenger.trim();
      seal.textContent = session.held ? (name ? `Held for ${name}` : 'Held') : 'Hold a seat';
      seal.setAttribute('aria-pressed', session.held ? 'true' : 'false');
    };

    const tick = () => {
      const time = new Date();
      clock.dateTime = time.toISOString();
      clock.textContent = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    };
    tick();
    renderCopy();
    const clockTimer = window.setInterval(tick, 1000);
    const unsub = session.subscribe(renderCopy);
    passenger.addEventListener('input', () => session.setPassenger(passenger.value));
    seal.addEventListener('click', () => session.setHeld(!session.held));
    cycle.addEventListener('click', () => session.setSailingIndex((session.sailingIndex + 1) % brand.sailings.length));
    chip.addEventListener('click', async () => {
      const code = `${sailing.departs} ${sailing.destination} berth ${sailing.berth}`;
      try {
        await navigator.clipboard.writeText(code);
        paintLog.textContent = `Copied ${code}.`;
      } catch {
        paintLog.textContent = code;
      }
    });

    const canvas = hostCanvas(stage, supported, 'ql-canvas-slip');
    if (!(berth instanceof HTMLCanvasElement) || !canvas) {
      return () => {
        window.clearInterval(clockTimer);
        unsub();
      };
    }
    registry.slipCanvas = canvas;
    berth.setAttribute('content', 'drawable');
    berth.setAttribute('layoutsubtree', '');

    const outer = drawable2d(canvas);
    const inner = drawable2d(berth);
    if (!outer || !inner) {
      return () => {
        window.clearInterval(clockTimer);
        unsub();
      };
    }

    let size: CanvasSize | null = null;
    let berthSize: CanvasSize | null = null;
    let misses = 0;
    const frameNames: string[] = [];
    let frameQueued = false;

    const noteOrder = (name: string) => {
      frameNames.push(name);
      if (frameQueued) return;
      frameQueued = true;
      queueMicrotask(() => {
        orderLog.textContent = `This frame: ${frameNames.join(' then ')}.`;
        frameNames.length = 0;
        frameQueued = false;
      });
    };

    const draw = () => {
      if (!size) return;
      const { scaleX, scaleY } = size;
      outer.reset();
      outer.fillStyle = brand.color.mist;
      outer.fillRect(0, 0, canvas.width, canvas.height);

      const manifestSize = elementGridSize(canvas, manifest, scaleX, scaleY);
      const dx = 36 * scaleX;
      const dy = Math.max(28 * scaleY, (canvas.height - manifestSize.height) / 2 - 24 * scaleY);
      const angle = reduced ? 0 : -0.035;

      const line = shown.offsetHeight || 24;
      const quoteY = dy + manifestSize.height + 78 * scaleY;
      outer.drawElementImage(conditions, 0, 0, conditions.offsetWidth, line, dx, quoteY, {
        preserveElementGeometry: true,
      } satisfies DrawElementImageOptions);

      const chipY = dy + manifestSize.height + 18 * scaleY;
      outer.drawElementImage(chip, dx, chipY, 168 * scaleX, 46 * scaleY);

      outer.save();
      outer.translate(dx, dy);
      outer.rotate(angle);
      outer.drawElementImage(manifest, 0, 0);

      const nx = now.offsetLeft * scaleX;
      const ny = now.offsetTop * scaleY;
      outer.beginPath();
      outer.fillStyle = brand.color.buoy;
      outer.arc(nx + (now.offsetWidth * scaleX) / 2, ny + (now.offsetHeight * scaleY) / 2, 11 * scaleX, 0, Math.PI * 2);
      outer.fill();
      outer.drawElementImage(now, nx, ny);

      const sealSize = elementGridSize(canvas, seal, scaleX, scaleY);
      const pad = 16;
      const sw = seal.offsetWidth + pad * 2;
      const sh = seal.offsetHeight + pad * 2;
      const sealX = manifestSize.width - sealSize.width * 0.62;
      const sealY = -sealSize.height * 0.22;
      outer.drawElementImage(
        seal,
        -pad,
        -pad,
        sw,
        sh,
        sealX - pad * scaleX,
        sealY - pad * scaleY,
        sw * scaleX,
        sh * scaleY,
      );
      outer.restore();
      misses = 0;
    };

    const unlistenInner = listenPaint(berth, () => {
      if (!berthSize) return;
      noteOrder('berth light');
      try {
        inner.reset();
        inner.drawElementImage(pip, 0, 0);
      } catch {
        requestPaint(berth);
      }
    });
    const unlisten = listenPaint(canvas, (changed) => {
      noteOrder('ticket');
      const names = changed.map(reason);
      paintLog.textContent = names.length ? `Redrew for ${names.join(', ')}.` : 'Painted with nothing new in the list.';
      try {
        draw();
      } catch (error) {
        misses += 1;
        if (misses < 6) requestPaint(canvas);
        else paintLog.textContent = error instanceof Error ? error.message : 'The ticket could not be drawn.';
      }
    });

    const stopSize = observeCanvasSize(canvas, (next) => {
      size = next;
      requestPaint(canvas);
    });
    const stopBerth = observeCanvasSize(berth, (next) => {
      berthSize = next;
      requestPaint(berth);
      requestPaint(canvas);
    });
    requestPaint(berth);
    requestPaint(canvas);

    return () => {
      window.clearInterval(clockTimer);
      unsub();
      unlisten();
      unlistenInner();
      stopSize();
      stopBerth();
      if (registry.slipCanvas === canvas) registry.slipCanvas = null;
    };
  },
};
