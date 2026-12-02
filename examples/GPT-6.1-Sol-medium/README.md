# Fieldwork

**A little more alive.** An original, bright botanical-studio template: oversized editorial type, orbital specimen cards, botanical SVGs, a field sheet, a sunlight planner, and a personal postcard. Not a darkroom, not a screenshot library, and not a copy of another example.

The enhanced edition draws **the actual HTML**, including buttons, a range input, an editable name, focus states and a live nested canvas. Each renderer has an independent, truthful fallback. The HTML edition moves the same nodes into visible ordinary layout; it does not clone or rasterize the DOM.

## Run, customize, build

```sh
pnpm install
pnpm dev
pnpm build
pnpm preview
```

`dist/` is the complete static site. No API server, parent-repository imports, CDN, analytics, external images, or runtime font requests to third parties. Node 22.12+ or 24 and pnpm 11 are recommended. This directory has its own workspace boundary, manifest and lockfile.

**Edit `src/content.ts`** for branding, palette, contact address, navigation labels, section copy, specimen data, field-sheet defaults and postcard copy. `hello@example.com` is deliberately a placeholder, not a fake lead-capture backend. The artwork is original procedural SVG in `src/art.ts`; typography is locally bundled Manrope and DM Mono. The stable technical inspector explains the implementation rather than repeating marketing copy.

`src/ui.ts` exports reusable section headings and four content components. `Surface` in `src/runtime.ts` owns enhancement, sizing, visibility, paint scheduling and fallback restoration. A renderer only implements `draw`, optional `resize`, and `dispose`. To add a section, reuse `sectionHead`, give its canvas and controls unique IDs, supply its content, and register a `Surface` with a unique `data-surface` value. Existing content components can also be used as normal HTML without their renderer.

The **Motion** switch pauses the specimen's 30-fps animation; reduced motion disables it initially. **Read as HTML** or `?html` forces normal HTML layout. **Under the surface** shows real paint/upload/geometry counters and exposes live hit regions read with `getElementTransform()`.

## Where every API feature does work

| Feature / exact name | Real job and implementation |
| --- | --- |
| `content="drawable"` and reflected `canvas.content` | Opt each enhanced host into layout; `supportsHic()` checks the reflected value and methods. `src/api.ts`, `runtime.ts`. |
| Default `content="fallback"` | Restoration puts content back into visible ordinary HTML and resets the old host to fallback. Unsupported browsers never conceal the ordinary content. `runtime.ts`. |
| Legacy `layoutsubtree` | Set beside the current attribute on enhanced hosts and the nested weather canvas; removed on restoration. No reliance on legacy upload APIs. |
| `drawable`; isolated paint roots | Real articles, form, independent stamp, weather readout and postcard postage. The attribute is markup or `toggleAttribute`, never an invented reflected property. `ui.ts`, `worker.ts`. |
| Blockified, statically positioned direct children | Renderer source cards use fixed border-box layout. Drawing, not absolute positioning of direct canvas children, places them on the stage. |
| Drawable containing block | The postcard's positioned postage is contained inside its source article; it cannot position against the page. The field sheet similarly contains its weather station. |
| Nested drawables and excluded subtrees | The **worker postcard's postage** is nested and drawable. Its space stays in the card, but the parent snapshot omits its pixels. Two separate captures/draws compose it only after conditions are saved. `worker.ts`, `postcard.worker.ts`. |
| Nested canvases; reverse paint order | A real weather canvas lives inside the field sheet. It paints the light readout before the outer field canvas draws the sheet's fresh pixels. Browser test records `inner`, then `outer`. `two-d.ts`. |
| `paint`, `CanvasPaintEvent`, `changedElements` | All native rendering/capture happens in real paint events. A set accumulates changed elements while offscreen. GL/GPU upload only changed or newly allocated/invalidated textures. Empty events redraw without needless uploads. `runtime.ts`, `webgl.ts`, `webgpu.ts`. |
| `onpaint` | The inner weather canvas owns this single handler slot. The other renderers use listeners so handlers coexist. `two-d.ts`. |
| `requestPaint()` | Startup, resize, entry into the viewport, interactive changes, offscreen export, and a throttled 30-fps specimen orbit. Other stages render on demand. `runtime.ts`. |
| DOM changes next frame; canvas changes this frame | Inputs change the DOM **outside** paint. Paint handlers consume recorded snapshots and only draw/update interaction metadata. No text counters are written inside drawable subtrees during paint. Diagnostics update outside canvases. |
| `ctx.reset()` | Every 2D paint is a complete redraw with no accumulated transforms or clipping. Worker rendering does the same. |
| `drawElementImage(el, dx, dy)` | Draw the native inner weather readout at its natural size. `two-d.ts`. |
| `drawElementImage(el, dx, dy, dw, dh)` | Fit the field sheet and independent live stamp into the device-sized stage; the worker also fits the postcard and postage. |
| `drawElementImage(el, sx, sy, sw, sh, dx, dy)` | Moving the stamp reveals a small border/ink swatch from the sheet. The negative source outset includes the CSS shadow outside its border box. |
| `drawElementImage(el, sx, sy, sw, sh, dx, dy, dw, dh)` | The detail loupe samples and enlarges the field sheet's headline. It is a decorative copy, not another interactive DOM node. |
| Source crops and ink overflow | The loupe crops in CSS pixels; the border swatch uses `-8` source outsets. CSS shadow on the sheet is recoverable with that source rectangle. |
| `preserveElementGeometry` | Reflection, loupe and border swatch never steal the sheet's live geometry. A single semantic element can appear more than once. |
| CSS px / grid px / device px / texture px | Layout and geometry use CSS pixels. Destination coordinates use the measured grid-to-CSS ratios independently in X and Y. The ResizeObserver reports physical pixels. Texture dimensions are rounded-up natural grid sizes. |
| `device-pixel-content-box`, `devicePixelContentBoxSize` | Each main host and weather canvas is sized to the native physical content box. A missing physical-box implementation uses content dimensions × DPR. Resizing explicitly requests a fresh paint. `runtime.ts`, `two-d.ts`. |
| `box-sizing: border-box` | Source width includes border and padding, consistently with the snapshot origin. Global CSS rule. |
| `getElementImageDefaultSize()` | GL/GPU allocate natural-sized textures with `Math.ceil`; the worker checks snapshot dimensions on its associated OffscreenCanvas. |
| Automatic 2D geometry | Field sheet, stamp, readout and worker postcard use real automatic geometry from their drawing calls. No hand-authored DOM hit polygons. |
| `updateElementGeometry`, `canvasTransform` | GL's same perspective matrix drives shader vertices and DOM geometry. GPU uses its exact CSS translation. Worker synchronizes its transformed card after drawing. `geometry.ts`, `webgl.ts`, `webgpu.ts`, `postcard.worker.ts`. |
| Full 4×4 `DOMMatrix`, perspective | The specimen is a projected tilted plane. A native button on that plane is verified with `elementFromPoint`, not a guessed raycast. The shader changes color only, never geometry. |
| `canvasClip` | Detail inspection visibly crops the stamp and restricts its click region to the same local CSS-pixel window, evaluated through its canvas transform. Browser tests check real clicks and the excluded region. `two-d.ts`. |
| Hit-test order; `preserveHitTestOrder` | The sheet's metadata can be refreshed after the foreground stamp without promoting it over the stamp. Worker card metadata similarly preserves its established order. |
| `getElementTransform()` | Inspector hit-region overlays project the browser's actual stored 4×4 matrices. Main thread only. `main.ts`. |
| `clearElementGeometry()` | The worker clears undrawn postage; restoration clears main-thread drawable geometry. Hidden postage is inert and aria-hidden, not an invisible keyboard target. |
| `texElementSubImage2D()` | The specimen's live HTML is a WebGL2 texture. Explicit `texImage2D(..., null)` storage precedes uploads; filters and clamp modes work with non-power-of-two source cards. |
| `WebGLCopyElementImageConfig` | Full CSS source rectangle and explicit texture `width`/`height` are supplied to the upload. |
| `UNPACK_FLIP_Y_WEBGL` | Source rows and the fragment shader's texture coordinates agree, so the real HTML appears upright. |
| `drawElementImageToTexture()` | The light planner's actual form becomes a WebGPU texture, composited with a sunlight-dependent shader. The range and submit button remain native DOM controls. |
| `GPUDrawElementImageSource` | All four optional CSS crop fields are supplied together, never a partial crop dictionary. |
| `GPUDrawElementImageDestination` | Explicit texture, `size`, `origin`, `mipLevel`, `aspect`, `colorSpace`, `premultipliedAlpha` specify a predictable upload into the live form texture. |
| WebGPU usage flags | `TEXTURE_BINDING \| COPY_DST \| RENDER_ATTACHMENT` reserve compatible texture storage. Resize reallocates; disposal destroys textures, buffer and device. |
| `captureElementImage()` and `ElementImage` | Capture postcard and its nested postage **in paint**, then transfer handles to the worker. No DOM elements cross threads. |
| Transfer list | Both snapshots and the associated OffscreenCanvas use real `postMessage` transfer lists, not structured copies of DOM markup. `worker.ts`. |
| `ElementImage.close()` | Worker closes replaced/current snapshots and releases them on disposal/error. A failed second capture closes the first handle. |
| `transferControlToOffscreen()`, `OffscreenCanvasRenderingContext2D` | The visible postcard canvas is transferred only after a worker capability handshake. Native offscreen `drawElementImage` paints the actual snapshot. |
| Offscreen geometry methods | Worker uses `getElementImageDefaultSize`, automatic 2D geometry, `updateElementGeometry`, and `clearElementGeometry` on snapshots belonging to its associated canvas. |
| `elementgeometryupdate`, `ElementGeometryUpdateEvent.elements`, `onelementgeometryupdate` | Actual atomic worker geometry notifications drive the inspector's batch counter. No invented worker acknowledgements stand in for this browser event. |
| Real controls, focus rings and carets | The specimen button, stamp button, GPU range and worker name input are real HTML. Browser focus/caret rendering is part of their snapshots. |
| `drawFocusIfNeeded()` | Keyboard focus on the stamp gets an additional custom elliptical canvas ring. The HTML button retains its own native focus styling as well. |
| `inert`, `aria-hidden` | Postage is decorative and non-focusable. Undrawn worker postage loses geometry. Fallback uses the same visible, labelled content once, without duplicate hidden clones. |
| Read-back-allowed rendering / media export | Worker `convertToBlob()` exports real canvas PNG pixels. Fallback explicitly exports a generated, editable SVG instead; it never claims that a DOM SVG is a native PNG snapshot. |
| Feature detection; partial support | Base API, GL upload, GPU queue method, adapter, worker API and transfer support are checked separately. Errors and context/device loss are surfaced; the affected stage restores usable HTML. |

## Rules, gotchas, and scope

- Snapshots are taken **after layout/Paint**, not when a draw method is called. Requesting paint does not itself make an element's first snapshot synchronously available. Source images must belong to the drawing canvas (or its transferred OffscreenCanvas). Arbitrary captured `ElementImage`s **cannot** be drawn into an unrelated OffscreenCanvas; Chrome 157 throws a different-canvas exception. This was observed while checking the implementation.
- `drawable` establishes isolation and a containing block, but does not grant cross-origin pixel access. Default drawing starts at the source border box before its CSS transforms. Explicit source rectangles can crop or include overflow.
- Geometry updates do not draw pixels or trigger a paint. Omitted geometry dictionary members preserve previous state. Default updates promote an element to the interaction stack; preservation is explicit.
- Source rectangles are CSS pixels, destination rectangles are grid/texture pixels. Do not replace measured X/Y ratios with DPR. A resized bitmap is empty until redrawn.
- The field stamp is a **separate direct paint root** in the enhanced edition and is restored to its HTML anchor in fallback. Testing a positioned nested 2D stamp in this Chrome build produced transparent snapshots; that configuration is **not claimed to work**. Nested drawables are instead exercised by the verified worker postcard/postage pair. Nested canvases are independently exercised by the live weather station.
- The corpus flags `canvasClip` coordinate-space interpretation as an open item. Browser verification here confirms **local stamp-space CSS rectangles**, transformed by the element's existing geometry. Canvas-space rectangles can accidentally exclude the entire button. Foreground geometry is committed after all decorative copies, so background updates cannot take the stamp's hit priority. The tests check both a real button click and a point in the removed region.
- Worker updates are asynchronous and browser-batched. Backpressure permits one in-flight snapshot set; superseded changes cause another paint rather than unbounded transfers. Export forces a fresh associated-canvas snapshot even if the postcard has scrolled out of view, then waits for drawing before exporting. Rendering normally pauses offscreen and in background documents.
- Focus, caret blink, controls, scrollbars, text selection, find-in-page/text-fragment markers and forced colors may be represented. Excluded information includes cross-origin images/frames/CSS URLs and tainted canvases, cross-origin SVG references, visited styles, spellcheck/grammar markers, pending autofill, OS theme/system-color information, subpixel text AA, captions/media controls and IME UI. Exclusions also apply to invalidation timing. This site uses same-origin assets and never attempts to bypass these restrictions.
- Forced colors selects ordinary HTML rather than attempting to imitate system colors in a shader. More contrast strengthens text/borders. Reduced motion applies to CSS and renderer scheduling, not just animation duration.
- The explainer's rejected looping paint timings, synchronous threaded-effects design and future **auto-updating canvas** are discussion/future work, **not callable features**. No synthetic paint events, pretend replay API or “main-thread-free DOM” is implemented.
- Legacy `texElementImage2D`, `copyElementImageToTexture` and CSS-transform geometry fallbacks are documented historical spellings, not alternatives silently called here. The current APIs are used; unsupported current APIs get visible HTML.
- Three.js `HTMLTexture`, Babylon.js `HtmlTexture`, PlayCanvas HTML sources, PixiJS `HTMLSource`, and CanvasUI are ecosystem integrations, not additional browser primitives. This template intentionally implements the native API directly with no renderer library.
- Chrome version claims come from the supplied Chrome documentation. Actual method detection, not the user-agent string, determines enhancement.

## Accessibility

Native headings, labels, controls, a skip link, semantic sections, keyboard range input, a polite status region, a native modal dialog with Escape/focus return, non-animated alternatives and visible focus are used throughout. No canvas-level pointer handlers impersonate the real controls. The transformed specimen button and worker name field remain native interaction targets.

The template does not simulate a screen reader, claim automatic conformance, or duplicate the accessibility tree with an overlay DOM. Use real assistive technology and your final content when shipping.

## Browser verification

```sh
pnpm test
# If a suitable installed browser is not available:
pnpm exec playwright install chromium
# Or point tests at a native Chrome 157+ binary:
CHROME_PATH="/path/to/chrome" pnpm test
```

Tests cover native 2D/WebGL/WebGPU/worker rendering, transformed native clicks, range keyboard interaction, live text, worker geometry notifications, PNG and fallback SVG downloads, native pixel readback, clipping, reverse nested paint order, texture caching, mobile overflow, reduced motion, forced colors, missing-API fallback, dialog Escape/focus return, and serious/critical axe findings. Screenshots and the actual exported PNG are saved under ignored `test-results/`.

Verification environment: installed **Chrome 157.0.8103.39**, isolated Playwright profiles on macOS; desktop and 375px mobile layouts; reduced-motion and DPR-2 emulation. Native `devicePixelContentBoxSize` is tested against the actual reported box, not against an assumed DPR multiplier: emulated DPR is not necessarily the physical compositor's pixel ratio.

**Results:** all six production-build browser tests passed. A separate browser smoke check on the deployed Cloudflare URL verified native 2D, WebGL, WebGPU, worker asset loading and geometry notifications, transformed controls, live edits, PNG export, and the editable HTML edition's SVG export, with no browser errors.

**Not verified:** real screen-reader output (VoiceOver/NVDA), physical touch hardware, real multi-monitor/DPR changes, Firefox/Safari native implementations, all privacy exclusions, and legacy browser spellings. The positioned-nested-2D configuration described above is not presented as verified.

## Cloudflare

`wrangler.jsonc` serves the static build via **Workers Static Assets**; there is no Worker application server.

```sh
pnpm exec wrangler login
pnpm deploy
```

Change `name` in `wrangler.jsonc` for your project. In CI, supply Cloudflare credentials through the environment; never commit them. `pnpm deploy` builds before publishing.

**Live:** [fieldwork-living-canvas.gharsallah-abderrahmen.workers.dev](https://fieldwork-living-canvas.gharsallah-abderrahmen.workers.dev). Published with `npx wrangler deploy` after browser authorization, as approved by the user because no Cloudflare MCP tool was exposed in this session. The public URL returned HTTP 200 and passed the browser smoke check above.

## Research and originality

API behavior was researched from the supplied repository's `docs/research/`, `docs/CONCEPTS.md`, `docs-llm/git-official-docs/README.md` and security questionnaire, the five Chrome documentation pages in `docs-llm/html-in-canvas-blogs/`, `src/hic/`, and `src/guide/content.ts`. These are research inputs, not runtime dependencies. No file from another `examples/` project, including the official example source trees, was opened or borrowed.

Primary references: [WICG living explainer](https://github.com/WICG/html-in-canvas) and [Chrome API documentation](https://developer.chrome.com/docs/web-platform/html-in-canvas). This code, design and botanical SVG artwork are original. Bundled fonts retain their package licenses.
