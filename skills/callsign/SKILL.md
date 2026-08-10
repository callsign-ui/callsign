---
name: callsign
description: Resolve stable three-word Callsign UI references to authored source. Use when a user mentions a three-word interface callsign, points out a labeled UI element, asks what a callsign identifies, or gives rapid-fire UI feedback containing Callsign names.
---

# Callsign

<!-- callsign-managed-skill:v1 -->

Treat a three-word callsign as a source address, not as a visual description.
Resolve it from the repository before searching the DOM or guessing which
component the user means.

## Resolve a reference

From anywhere inside the project, run:

```sh
npx callsign resolve "cedar orbit title"
```

Read the structured JSON result:

- `source.source.projectRelativeFile`, `line`, and `column` identify the
  authored element.
- `source.sourceKey` is its stable source identity.
- `liveTargets` describes currently rendered instances when a browser session
  is connected. An empty list does not invalidate the source result.
- `recovered: true` means Callsign corrected a minor dictation error because
  exactly one known address matched.

Open the reported source before explaining or changing it. Use runtime target
details only to distinguish rendered instances of the same authored element.

## Handle failures

- If the result is `ambiguous`, show the candidates and ask the user which one
  they meant. Do not choose one silently.
- If the result is `not-found`, check the spoken words once for an obvious
  transcription error, then ask the user to activate Callsign and hover the
  element again.
- If the CLI reports missing configuration or source index, explain that the
  Callsign Vite integration must run once in development. Do not substitute a
  DOM selector as a permanent identity.

Resolve multiple callsigns independently. Route changes, hover order, and an
active browser connection are not required for reverse lookup.

## Respect task scope

Resolving a callsign authorizes inspection, not an edit. If the user requested
a fix, inspect the surrounding component and follow the repository's normal
change and verification workflow. If they only asked what the element is,
report the source and its role without modifying code.
