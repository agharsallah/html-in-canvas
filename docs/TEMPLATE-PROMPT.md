Build an original, wow-level website template that showcases the full WICG HTML-in-Canvas API: real, live, accessible HTML drawn into canvas (2D, WebGL, WebGPU, workers).

1. Learn the API yourself from this repo: `docs/research/`, `docs/CONCEPTS.md`, `docs-llm/`, `src/hic/` and `src/guide/content.ts`. Find every concept, rule, unit and gotcha, and use the exact API names you find there.
2. Do not open or borrow from the `examples/` folder. Your template must be original, and must not look like this repo's darkroom theme.
3. Use every HTML-in-Canvas feature you discover, each doing a real job in the page, and list in the README where each one is used.
4. The concept, art direction and interactions are yours to choose. Explore, experiment and surprise us.
5. Make it practical for real projects: content and branding are changed in one place, and sections are reusable.
6. Make it accessible and keyboard-friendly, and give it a graceful fallback in browsers without the API (Chrome 157+ has it).
7. Make it standalone: its own folder with its own pnpm, TypeScript and Vite setup, importing nothing from the rest of the repo.
8. Make it hostable on Cloudflare: a static `dist/` build, a `wrangler` config and a deploy script.
9. Verify it in the browser. Report anything you could not verify instead of claiming it works.
