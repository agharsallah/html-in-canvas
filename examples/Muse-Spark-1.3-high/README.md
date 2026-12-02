# Solstice Field Almanac

An original website template showcasing the full **WICG HTML-in-Canvas** API:
real, live, accessible HTML drawn into canvas — 2D, WebGL, WebGPU, and workers.

Concept: a seed library's summer-fair almanac. Every poster, ticket, timetable
and stamp on the page is live HTML (buttons, inputs, timetables) developed into
canvas. Nothing here is borrowed from the repo's `examples/`; the art direction
is an editorial seed-paper almanac, not the darkroom.

## Run it

```sh
pnpm install
pnpm dev      # → http://localhost:5173 — open in Chrome 157+
pnpm build    # static output in dist/
pnpm preview  # serve dist/ locally on :4173
./deploy.sh [project-name]  # build + Cloudflare Pages deploy
```

Needs **Chrome 157+** for the drawing calls. Other browsers get the same content
as styled paper (graceful fallback, auto-detected; force it with the
“Force paper fallback” button in §06).

## Change the brand / content in one place

- [`src/brand.ts`](src/brand.ts) — name, org, season, palette, contact.
- [`src/content.ts`](src/content.ts) — hero copy, seed packets, fair timetable,
  section headers. Every section renders from this file.

## Reusable sections

Each section is one self-contained module exporting an `init*()` function,
wired in [`src/main.ts`](src/main.ts):

- `src/sections/hero.ts` — fair-ticket poster (Fig. A)
- `src/sections/wall.ts` — seed wall
- `src/sections/units.ts` — paper sizes & grains
- `src/sections/tilt.ts` — tilted noticeboard (WebGL)
- `src/sections/vault.ts` — night vault (WebGPU)
- `src/sections/post.ts` — post room (worker) + `src/worker/post-worker.ts`
- `src/sections/care.ts` — care & fallback, brand/content binding

Local API helpers (fresh, standalone — no repo imports):

- `src/hic/types.ts` — minimal proposal declarations + `markDrawable`
- `src/hic/capabilities.ts` — feature detection
- `src/hic/sizing.ts` — DPR-crisp canvas sizing via ResizeObserver
- `src/hic/paint.ts` — `paint`-event wrapper + `requestPaint` kick

## Where every HTML-in-Canvas feature is used

| Feature (exact API name) | Where it works in this template |
|---|---|
| `content="drawable"` opt-in | Every demo canvas (`index.html`, set again in each section) |
| `drawable` attribute | Ticket, timetable, packets, notices, vault wrap (`hero.ts`, `wall.ts`, `units.ts`, `tilt.ts`, `vault.ts`) |
| Nested drawables | “you” spark + nested seal canvas (`hero.ts`, `wall.ts`) |
| `paint` event / `onpaint` | All 2D + WebGL canvases (`hic/paint.ts`, every section) |
| `CanvasPaintEvent.changedElements` | Hero readout names changed tags (`hero.ts`) |
| `requestPaint()` | Clock tick, every button, resize (`hic/paint.ts`, `hic/sizing.ts`) |
| Next-frame rule | “Show next-frame lag” writes DOM in paint, lands next frame (`hero.ts`) |
| Reverse tree order | Nested seal canvas paints before the outer poster; order logged (`hero.ts`) |
| `drawElementImage` 3-arg | Ticket, packet 1, default-size card (`hero.ts`, `wall.ts`, `units.ts`) |
| `drawElementImage` 5-arg | Scaled timetable band, packet 2 (`hero.ts`, `wall.ts`) |
| `drawElementImage` 9-arg (source crop) | Timetable crop, packet-3 band (`hero.ts`, `wall.ts`) |
| `drawElementImage` 7-arg (source+pos) | Detail packet (`wall.ts`) |
| Source-rect / ink overflow | Crop button shows CSS-px source rect (`hero.ts`) |
| Grid vs CSS px units | §02 dual-size draw + readout (`units.ts`) |
| DPR-crisp sizing (`devicePixelContentBoxSize` thinking, `canvas.width` scale) | `fitCanvas` ResizeObserver (`hic/sizing.ts`, all 2D/WebGL) |
| `getElementImageDefaultSize` | Readout + WebGL texture pre-alloc (`units.ts`, `tilt.ts`) |
| `updateElementGeometry` | All notice placements, batch demo (`tilt.ts`, `post.ts`) |
| `canvasTransform` | DOMMatrix per notice, arrow-key slide (`tilt.ts`) |
| `canvasClip` | “Clip the board” toggle (`tilt.ts`) |
| Hit-test order + `preserveHitTestOrder` | Bring-forward + keep-order toggle; cutting button hit-tested (`tilt.ts`) |
| `preserveElementGeometry` | Encore “you” drawn without moving its hit box (`wall.ts`) |
| `getElementTransform` | Tilt readout prints the live matrix (`tilt.ts`) |
| `clearElementGeometry` | “Unpin pine notice” removes it from hit test (`tilt.ts`) |
| `texElementSubImage2D` (+ `width/height` config) | Per-notice texture upload (`tilt.ts`) |
| `drawElementImageToTexture` (`source`, `colorSpace`, `premultipliedAlpha`, `size`) | Lantern ticket → WebGPU texture (`vault.ts`) |
| `captureElementImage` → `ElementImage` (Transferable, `close()`) | Same-canvas stamp snapshot posted to worker; worker `close()`s after composing (`post.ts`, `post-worker.ts`) |
| `OffscreenCanvas` worker drawing | Worker adopts display canvas via `transferControlToOffscreen`, draws snapshot, presents live (`post.ts`, `worker/post-worker.ts`); detached-bitmap fallback kept |
| `elementgeometryupdate` / `ElementGeometryUpdateEvent.elements` | Listeners on hero + worker offscreen canvas; main-thread updates apply synchronously (no event in Chrome 157 — observed, not assumed) (`post.ts`, `worker/post-worker.ts`) |
| Accessibility (focus/caret, `inert`, labels) | Ticket input focus demo, canvas `role="img"` + labels, skip link, keyboard controls (`care.ts`, `index.html`) |
| `drawFocusIfNeeded` | Focus ring painted for the focused live control under the wall canvas (`wall.ts`) |
| Read-back-allowed rendering | Cross-origin image in vault is withheld from snapshots (`vault.ts`) |
| Feature detection + fallback | Support badge, §06 checklist, auto paper fallback (`care.ts`) |
| `layoutsubtree` (legacy) | Intentionally **not** set — documented as obsolete; noted here |

Verified gotchas (found by testing in Chrome 157, kept in the code as guards):
- `drawElementImage` arity is strict: a 4-argument call throws — the hero readout now surfaces paint errors instead of swallowing them.
- An `ElementImage` draws only into its own canvas ("captured from a different canvas" throws) — hence `transferControlToOffscreen` + same-canvas capture in the post room.
- `updateElementGeometry` registers on the nearest drawable ancestor only (nested-canvas descendants throw `InvalidStateError`) — the batch demo scopes to `:scope > [drawable]:not(canvas)`.
- Main-thread geometry applies synchronously with no `elementgeometryupdate`; the offscreen listener is registered per IDL but Chrome 157 never fires it here — the log says exactly that.

## Cloudflare

Live: **https://solstice-field-almanac.pages.dev** (production branch `main`).

- [`wrangler.toml`](wrangler.toml) — Pages project, serves `./dist`.
- [`deploy.sh`](deploy.sh) — `pnpm install` → `pnpm build` → `wrangler pages deploy ./dist`.
- `dist/` is fully static (no functions), so any static host works too.
- This revision was deployed through the official Cloudflare MCP server (`search` + `execute` tools): project creation, upload token, asset upload (`check-missing` → `/pages/assets/upload`, BLAKE3 manifest hashes exactly as `wrangler` computes them) and deployment creation — no CLI login required.

## Accessibility & keyboard

Skip link, landmark sections, native buttons/inputs everywhere, canvases are
`role="img"` with labels and `tabindex="0"`, arrow/`C` keys mirror pointer on
the board, `prefers-reduced-motion` stops the clock, focus outlines everywhere.
