# Design contract

## Goal

Let a reviewer identify an exact authored interface element in ordinary speech,
then let a developer or coding agent resolve that phrase directly to source.

## Architecture

```text
Svelte source index -> verified three-word table -> Vite development module
                                                    |
rendered DOM <- Svelte development provenance <- inspector overlay
                                                    |
local CLI <- generated reverse index <- optional live runtime receipt
```

The address identifies authored source. Browser routes, rectangles, sessions,
hover order, and repeated rendered instances are optional runtime evidence and
never participate in source identity.

The Svelte adapter keeps two filesystem boundaries explicit: the authored source
directory scanned by the indexer and the application root used to normalize
relative runtime metadata. Consumers provide both when they differ.

## Acceptance

- The same source coordinate, address version, and salt produce the same address
  across machines, routes, reloads, and browser sessions.
- Exact resolution does not require a running browser.
- Repeated instances share one source address and keep distinct runtime targets.
- Pointer inspection adds no repository scan, hashing, or network lookup.
- Production builds contain no inspector bootstrap, overlay, transport, source
  table, or development endpoint.
- The default shortcut uses the platform primary modifier plus Shift and I.
- Source, tests, docs, and defaults contain no consumer-specific assumptions.

## Stop rules

- Do not infer source from text, selectors, geometry, or DOM ancestry.
- Do not silently resolve collisions or rename addresses during startup.
- Do not expand beyond Svelte and Vite without a tested provenance adapter.
- Do not add a hosted service, account system, browser extension, voice capture,
  database, or agent-specific protocol to the core workflow.
