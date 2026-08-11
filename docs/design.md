# Callsign design contract

## Goal

Let a reviewer identify an exact authored interface element in ordinary speech,
then let a developer or coding agent resolve that phrase directly to source.

Callsign gives every inspectable authored element a stable, speakable name. The
name is the product primitive; source resolution is the capability it unlocks.

## Architecture

```text
framework source index -> verified callsign table -> Vite development module
                                                        |
rendered DOM <- explicit provenance adapter <- inspector overlay
                                                        |
local CLI <- generated reverse index <- optional live runtime receipt
```

The address identifies authored source. Browser routes, rectangles, sessions,
hover order, and repeated rendered instances are optional runtime evidence and
never participate in source identity.

Each supported framework owns an explicit source-index and runtime-provenance
adapter. Svelte reads compiler development locations. React and Vue receive an
exact source anchor before their normal Vite compiler runs. No adapter reads
private framework state or infers source from rendered DOM content.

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

## Public identity

- Product name: Callsign.
- Package: `@callsign-ui/callsign`.
- CLI and generated project directory: `callsign` and `.callsign/`.
- License: Apache-2.0.
- Current support is Svelte 5, React 18/19, and Vue 3 with Vite 6 or 7.
- The project never implies that it records voice, sends prompts, or requires a
  particular coding agent.

## Launch-page UI contract

- Surface role: explain and demonstrate the complete point, say, resolve loop
  on one public page. It does not become a documentation portal or dashboard.
- Density: editorial developer-tool landing page with one dominant interactive
  demonstration and compact supporting proof.
- Primary action: start the demonstration. Secondary actions: read installation
  instructions and open the repository.
- Action outcomes: demo activation exposes callsigns on hover; selecting a
  target pins its callsign and updates the source-resolution result.
- States: inactive, inspecting, hovered, selected, resolved, keyboard focus,
  selected framework, and reduced-motion.
- Responsive behavior: two-column hero at wide desktop; a single-column flow
  below tablet width; the demo remains fully usable at 320 CSS pixels.
- Composition: restrained warm-black canvas, off-white type, one signal-yellow
  accent, precise rules, and an authored vector mark. The demonstration—not
  decoration—is the visual focal point.
- Non-goals: gradients, stock illustration, faux 3D, radio-wave imagery,
  framework-logo walls, long feature grids, testimonials, pricing, or signup.
- Framework proof: the public model switches the same source result among
  Svelte, React, and Vue. The repository example runs three real framework apps
  behind the same tab contract; it is the executable authority for that claim.

## Stop rules

- Do not infer source from text, selectors, geometry, or DOM ancestry.
- Do not silently resolve collisions or rename addresses during startup.
- Do not expand to another framework without unit, browser E2E, and production
  leakage tests for its provenance adapter.
- Do not add a hosted service, account system, browser extension, voice capture,
  database, or agent-specific protocol to the core workflow.
