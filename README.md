# UI Ref

UI Ref gives authored Svelte elements stable three-word development addresses.
Point at an interface element, say its address in any voice or text channel, and
resolve it directly to the source file, line, and column.

The inspector is development-only. It does not record audio, depend on a coding
agent, annotate application source, or enter production bundles.

## Install

This repository is private. Authorized consumers can pin a Git revision:

```sh
npm install --save-dev github:ehsuun/ui-ref#<commit>
```

Create `.ui-ref/config.json`:

```json
{
  "schemaVersion": 1,
  "projectId": "my-app",
  "addressVersion": "voice-v1",
  "addressSalt": "my-app-source-v1",
  "sourceIndexFile": ".ui-ref/source-index.json",
  "runtimeFile": ".ui-ref/runtime/active.json"
}
```

Add the Vite plugin:

```ts
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import config from './.ui-ref/config.json';
import { uiReference } from '@ehsuun/ui-ref/vite';

const projectRoot = process.cwd();

export default defineConfig({
  plugins: [
    uiReference({
      ...config,
      projectRoot,
	  sourceRoot: resolve(projectRoot, 'src'),
	  runtimeSourceRoot: projectRoot
    })
  ]
});
```

Start the browser inspector from a development-only application bootstrap:

```ts
if (import.meta.env.DEV) {
  const { startUiReferenceInspector } = await import('@ehsuun/ui-ref/svelte');
  const stop = startUiReferenceInspector();
}
```

The default activation shortcut is `Command-Shift-I` on Apple platforms and
`Control-Shift-I` elsewhere. Press `Escape` to exit review mode.

Resolve an address from any terminal inside the project:

```sh
npx ui-ref resolve "amber otter window"
```

Resolution works from the generated source index even when the browser is no
longer displaying that page.

## Boundaries

- Svelte 5 and Vite are supported.
- The source index is generated at dev-server startup and updated per changed
  Svelte file during HMR.
- `sourceRoot` is the directory scanned for authored Svelte files.
  `runtimeSourceRoot` is the base Svelte uses for relative development metadata;
  in a normal Vite application it is the application root.
- Runtime lookup is a direct in-memory map read.
- Generated source and runtime indexes belong in `.gitignore`.
- Three-word addresses are stable for the same source coordinate, address
  version, and salt. Moving the authored element can change its address.
- A collision prevents the dev inspector from starting; the package never
  publishes a partially valid table.
