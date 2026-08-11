<p align="center">
  <img src="./site/callsign-mark.svg" width="76" height="76" alt="Callsign logo" />
</p>

<h1 align="center">Callsign</h1>

<p align="center"><strong>Every element has a name.</strong></p>

<p align="center">
  Stable, speakable source addresses for Svelte, React, and Vue interfaces.<br />
  <a href="https://callsign-ui.github.io/callsign/">Interactive demo</a> ·
  <a href="#install">Install</a> ·
  <a href="./docs/design.md">Design contract</a>
</p>

---

Callsign gives authored interface elements deterministic three-word names. Turn on
the inspector, point at an interface element, and say its callsign in any voice
or text conversation. A developer or coding agent can resolve those words
directly to the source file, line, and column.

```text
point at the UI  →  “cedar orbit title”  →  src/components/SessionTitle.tsx:14:3
```

Callsign is a development tool. It does not record audio, send prompts, require
a particular coding agent, annotate authored components, or enter production
bundles.

## Why

“The title above the results grid” is understandable to a person looking at the
same screen. It is not a reliable source reference. Screenshots help, but they
still leave the developer searching through rendered DOM, components, and
routes.

Callsign makes the reference itself precise and easy to speak:

- every authored source position receives one verified three-word callsign;
- the callsign is stable across routes, reloads, sessions, and machines;
- repeated rendered instances share the authored callsign while retaining
  distinct runtime targets;
- the reverse index resolves without a running browser;
- collisions fail closed instead of silently renaming an element.

## Support

| Surface | Status |
| --- | --- |
| Svelte 5 authored elements | Supported |
| React 18 and 19 intrinsic JSX elements | Supported |
| Vue 3 native template elements | Supported |
| Vite 6 and 7 development servers | Supported |
| macOS, Windows, and Linux browsers | Supported |
| Framework-private runtime inspection | Intentionally not used |
| Browser extension, hosted service, voice capture | Out of scope |

The DOM inspector and address compiler are framework-neutral. Source indexing
and runtime provenance are explicit adapters for Svelte, React, and Vue. React
and Vue receive exact development-only source attributes before their normal
Vite compilation; Callsign never reads fibers, component internals, selectors,
or visible text to infer source.

## Install

Until the first registry release, install the public Git repository directly:

```sh
npm install --save-dev git+https://github.com/callsign-ui/callsign.git
```

The install also places Callsign's agent-neutral skill at
`.agents/skills/callsign/SKILL.md`. Skills-compatible coding agents can then
recognize a spoken callsign and resolve it to source without product-specific
prompting. The installer only writes inside the consuming repository and will
not replace an unmanaged skill with the same name.

To repair the managed skill, or deliberately replace a conflicting local copy:

```sh
npx callsign install-skill
npx callsign install-skill --force
```

Create `.callsign/config.json`:

```json
{
  "schemaVersion": 1,
  "projectId": "my-app",
  "addressVersion": "voice-v1",
  "addressSalt": "my-app-source-v1",
  "sourceIndexFile": ".callsign/source-index.json",
  "runtimeFile": ".callsign/runtime/active.json"
}
```

Choose a stable `addressSalt` once. Changing it intentionally gives the project
a new callsign table.

Add the Callsign adapter before the corresponding framework plugin. Choose the
adapter for the application:

| Framework | Vite adapter | Browser bootstrap |
| --- | --- | --- |
| Svelte | `@callsign-ui/callsign/svelte/vite` | `@callsign-ui/callsign/svelte` |
| React | `@callsign-ui/callsign/react/vite` | `@callsign-ui/callsign/react` |
| Vue | `@callsign-ui/callsign/vue/vite` | `@callsign-ui/callsign/vue` |

For example, a React application uses:

```ts
// vite.config.ts
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import config from './.callsign/config.json';
import { callsign } from '@callsign-ui/callsign/react/vite';

const projectRoot = process.cwd();

export default defineConfig({
  plugins: [
    callsign({
      ...config,
      projectRoot,
      sourceRoot: resolve(projectRoot, 'src')
    }),
    react()
  ]
});
```

The legacy `@callsign-ui/callsign/vite` export remains an alias for the Svelte
adapter. New Svelte integrations should use the explicit `/svelte/vite` path.

Mount the inspector from a development-only application bootstrap:

```ts
if (import.meta.env.DEV) {
  const { startCallsignInspector } = await import('@callsign-ui/callsign/react');
  const stopCallsign = startCallsignInspector();
}
```

The shortcut is configurable without changing the Vite plugin:

```ts
startCallsignInspector({
  shortcut: {
    key: 'u',
    primaryModifier: true,
    shiftKey: false,
    altKey: true
  }
});
```

Add generated state to `.gitignore`:

```gitignore
.callsign/source-index.json
.callsign/runtime/
```

The project config stays tracked. The source index and live runtime receipt do
not.

## Three-framework example

The repository includes one interface authored independently in Svelte, React,
and Vue. One command starts a tabbed shell plus three real Vite development
servers:

```sh
git clone https://github.com/callsign-ui/callsign.git
cd callsign
npm install
npm run example:frameworks
```

Open `http://127.0.0.1:4300/`, choose a framework, focus the example, and press
`Shift-I`. Each tab uses its real framework compiler, Callsign Vite adapter,
browser bootstrap, source index, and local runtime receipt. The three apps share
the same presentation and repeated-card scenario so their results can be
compared directly. See [the example source](./examples/frameworks/).

## Use

Press `Shift-I`. Callsign ignores the shortcut while a form field or editable
surface has focus, so typing remains uninterrupted.

| Input | Result |
| --- | --- |
| Pointer movement | Inspect the element under the pointer |
| `P` | Pin or unpin the current element |
| `[` / `]` | Move through structural ancestors and descendants |
| `,` / `.` | Move through overlapping painted elements |
| `Escape` | Close the inspector |

The overlay shows the callsign and a tight rectangle around the current target.
It deliberately omits generated depth counters from the spoken name.

Resolve a callsign from any terminal inside the project:

```sh
npx callsign resolve "cedar orbit title"
```

The CLI emits structured JSON containing the exact source anchor. Minor
dictation errors can recover only when one known callsign wins unambiguously.

Useful commands:

```sh
npx callsign status
npx callsign recent
npx callsign resolve "cedar orbit title"
npx callsign acknowledge "cedar orbit title"
```

`acknowledge` briefly confirms the selected element in a connected browser. The
source resolution itself never depends on that browser connection.

## How identity works

```text
authored Svelte, JSX, or Vue source
    ↓ parse authored element positions
verified source index
    ↓ source key + version + project salt
three-word callsign table
    ├── framework adapter → browser inspector
    └── reverse JSON index  → local CLI
```

The callsign identifies authored source—not a DOM selector, rectangle, visible
text, component instance, route, or hover order. Browser evidence helps show
which rendered instance was under review, but it never becomes source identity.

At pointer time, Callsign performs direct map reads against the index built by
the Vite plugin. It does not scan the repository, hash source, or make a network
request while the pointer moves.

## Production boundary

The Vite plugin activates instrumentation only for the development server. A
production build contains none of the following:

- inspector bootstrap or overlay;
- source callsign table;
- local transport endpoints;
- source provenance metadata;
- runtime receipt writer.

Keep the dynamic import inside `import.meta.env.DEV` as shown above. Verify the
consumer production bundle as part of the application’s normal release gate.

## Configuration

| Field | Purpose |
| --- | --- |
| `projectId` | Stable project identity written into generated receipts |
| `addressVersion` | Explicit version for the address algorithm and vocabulary |
| `addressSalt` | Project-owned salt preventing accidental cross-project identity |
| `sourceRoot` | Directory scanned for authored `.svelte`, `.jsx`/`.tsx`, or `.vue` files |
| `runtimeSourceRoot` | Svelte-only base used to normalize compiler development provenance |
| `sourceIndexFile` | Generated reverse index used by the CLI |
| `runtimeFile` | Optional live browser receipt used for acknowledgement |

## Development

Requirements: Node.js 20 or newer.

```sh
npm install
npm run verify
```

`npm run verify` runs strict TypeScript checking, the package build, unit tests,
and the static-site contract. The public page is dependency-free and lives in
`site/`; run it locally with:

```sh
npx vite site
```

## Project principles

- Stable source identity over clever runtime inference.
- Constant-time interaction over background indexing during inspection.
- Pronounceable names over generated IDs.
- Honest framework support over speculative compatibility.
- A local development seam over accounts, clouds, or agent lock-in.

## License

Licensed under the [Apache License 2.0](./LICENSE).
