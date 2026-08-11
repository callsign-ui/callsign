# Agent instructions

This repository is a standalone development tool. Keep source, tests,
documentation, examples, defaults, and identifiers independent of every
consumer application.

- The framework-neutral DOM inspector, address compiler, transport, and CLI are
  the core.
- Svelte 5, React 18/19, and Vue 3 are supported through Vite 6 or 7 adapters.
- Add another framework only through explicit source-index and runtime-provenance
  adapters; do not infer source from DOM selectors or private runtime guessing.
- Development instrumentation must never enter a consumer production bundle.
- Address collisions fail closed. Never silently rename addresses at runtime.
- Keep the installation surface small: one Vite plugin, one development-only
  browser bootstrap, and one CLI.
- Do not add consumer names, consumer-specific styling, routes, domain concepts,
  or screenshots to this repository.
- Keep the public site a single static, dependency-free page. Its interactive
  example must demonstrate the real point, say, resolve model without claiming
  to run source indexing on GitHub Pages.
- The name, package, CLI, generated directory, browser protocol, and public API
  all use Callsign terminology. Do not reintroduce the temporary extraction
  name.
