# ADR 0003: Rooms use full 3D physics; the Garage stays the 2.5D tutorial

## Status

accepted (supersedes [ADR-0002](0002-3d-room-of-2-5d-boards.md) for rooms)

## Date

2026-12-01

## Context

The Garage's six 2.5D levels now work as the game's tutorial. The user wants "actual level building" next: the game broken into **rooms** with a 3D layout plus time (width, height, depth, and the run timeline). While building, the view starts from above and can be moved to areas of focus. Each room has its own goal (the user's example: cook an omelet for breakfast). ADR-0002 kept every machine on flat 2.5D boards inside a 3D room. Asked directly on 2026-12-01, the user chose **full 3D physics for rooms**, keeping the Garage as the 2.5D tutorial.

## Decision

- **Rooms are fully 3D sims:** bodies move and rotate on all axes. The sim rules are unchanged: deterministic Rapier, fixed 120 Hz, integer-mm specs, no `Math.random`, and a golden hash per room fixture.
- **Placement stays easy in 3D:**
  - **Top-down build camera:** building starts from above. The player can jump to named **focus areas** (e.g. "stovetop", "counter", "shelf") and tilt or zoom within limits. There is still no free-flying camera while building.
  - **Surface snap:** a part's depth comes from the surface under the cursor (counter, shelf, the top of another part), extending milestone 05's surface snap to 3D, so the player mostly chooses where on a surface and rarely sets a height by hand.
  - **Rotation:** yaw (turning on the surface) is the main rotation; tilt only where a part needs it (ramps, chutes).
- **The Garage stays 2.5D:** its six levels, golden fixture and plane lock are unchanged. A level declares `dims: 2.5 | 3`. Existing level files default to 2.5.
- **Run, scrub and the director camera work in 3D unchanged:** the timeline records full 3D poses already.
- **Rooms set multi-step goals:** a recipe-card checklist of goal steps, each a deterministic trigger.

## Consequences

### Positive

- Rooms can be real places (a kitchen counter, a workbench) with machines that use depth.
- The engine already supports 3D (Rapier 3D, Three.js). The Garage keeps working as a gentle 2.5D on-ramp.

### Negative

- 3D build UX is the biggest risk. It is handled with the top-down camera, focus areas and surface snap, and each needs playtests.
- 3D determinism needs its own golden fixture and cross-browser check.
- Goals with state (heat, cooking, cracking) need new deterministic trigger rules. Their design is deferred to a level-builder session with the user.

## Alternatives considered

- **ADR-0002 (3D room of 2.5D boards):** offered and not chosen. It is safer, but things can't move toward or away from the camera, which a kitchen-style room needs.

## Related

- [ADR-0001](0001-engine-and-stack.md) (engine and determinism), [ADR-0002](0002-3d-room-of-2-5d-boards.md) (superseded for rooms)
