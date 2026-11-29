# ADR 0001: Engine, language, physics, platforms and art style

## Status

accepted

## Date

2026-11-29

## Context

Chain Reaction Manor is a Rube Goldberg physics puzzler whose design depends on a **deterministic simulation**: the same build must give the same result on every machine. Replay codes, the Robustness seal (20 seeded jittered re-runs), near-miss replays and the future leaderboards/async relays all rely on it. The design calls for "real 3D physics on a mostly 2D plane" (2.5D), a warm, smooth, visually satisfying presentation, mouse/keyboard **and** gamepad controls, and shipping to both browser (itch.io) and desktop (Steam) from the start. v1 is the Garage vertical slice (8–10 levels, gravity and elastic parts). Assets are code-built primitives and audio is procedural.

## Decision

Build in **TypeScript** with **Three.js** for rendering and **Rapier 3D (deterministic WASM build)** for physics, with dynamic bodies locked to the board plane (Z translation locked, rotation about Z only). Bundle with **Vite**. Ship to the web directly and to desktop via **Electron**, which bundles one Chromium runtime. The sim runs at a fixed **120 Hz** step, fully separated from interpolated rendering, with seeded PRNG only. The art style is **warm workshop 3D**: low-poly code-built parts, wood/brass/felt palette, soft shadows, bloom and DoF post-processing, fixed side-on camera.

## Consequences

### Positive

- Rapier's deterministic build is designed for cross-platform bit-exact results, which directly enables replay codes and the Robustness seal without writing a physics engine.
- One codebase serves web and desktop. Electron's bundled Chromium makes the desktop runtime uniform.
- TypeScript and Vite give fast iteration and work with the existing browser QA tooling (`/qa-game`, CDP tests).
- Code-built geometry keeps visual meshes and physics colliders identical, which improves readability and needs no asset pipeline.
- The Gamepad API and Web Audio are built in, so no extra dependencies.

### Negative

- WASM physics plus post-processing in the browser has a lower performance ceiling than native engines. Megamachines (post-v1) may need instancing and LOD work (see `/threejs-perf`).
- Electron builds are large (~100 MB+).
- No visual level editor comes out of the box. Levels are authored as data, and an in-game editor may be needed later.
- Determinism across browsers (Chromium vs Firefox vs Safari) must be **proven by test**, not assumed.

## Alternatives considered

- **Godot 4:** great editor and desktop export, but its built-in physics is not cross-platform deterministic. We'd need a custom solver anyway, and web export is heavier.
- **Unity:** PhysX is not deterministic across machines, the setup is heavier, and the web build is large.
- **Custom 2D XPBD solver + Three.js:** guaranteed determinism and full control, but months of solver work before any gameplay. **Kept as the documented fallback** if Rapier's deterministic build fails the cross-browser determinism test.
- **Tauri instead of Electron:** smaller binaries, but it relies on system webviews with inconsistent WebGL/WASM behavior across OSes.
- **Pixel art / blueprint / clay styles:** rejected in favor of warm workshop 3D, which best fits the inventor's-mansion fiction and the "smooth & visually satisfying" goal. A blueprint look survives as the energy-overlay aesthetic.

## Related

- [`docs/gameplan.md`](../gameplan.md)
- [`docs/tech.md`](../tech.md)
- The first engine milestone must include a cross-browser determinism golden-hash test that validates this ADR.
