# ADR 0002: The manor is a 3D room built from 2.5D boards

## Status

superseded for rooms by [ADR-0003](0003-full-3d-rooms.md) (2026-12-01); still describes the 2.5D Garage tutorial boards

## Date

2026-11-30

## Context

The user wants the game to "eventually build into a whole 3D room". They also want gravity-only toy cars ("Vehicles", 1:64 scale) on tracks later in the game. The gameplan's anti-goals said "not open-world 3D: no free camera orbit, no full 3D physics puzzles", and ADR-0001 locks the sim to a single plane (Z translation locked, rotation only about Z) for readability and cross-platform determinism. We need to reconcile the 3D-room ambition with those constraints before the level builder (milestone 06) fixes the level file format.

## Decision

The manor's rooms are rendered as full 3D spaces made of several flat **boards**: wall sections, the workbench top seen side-on, shelves and the floor run. Each board is a 2.5D plane-locked sim region with its own 2D coordinates, and its placement in the room is a render-only 3D transform. All boards in a room live in one deterministic Rapier world, separated by a fixed offset along Z, and bodies stay plane-locked to their board. Parts and Vehicles move from one board to another only through explicit, deterministic **handoff portals** (an exit on board A teleports the body with its velocity to an entry on board B at a fixed step boundary). The build camera still frames one board at a time. Between boards, and on a run, it can fly through the 3D room.

## Consequences

### Positive

- The room can look and feel fully 3D (a whole garage coming alive) while every puzzle stays a readable 2.5D board.
- Determinism is preserved: no new physics freedom, and handoffs happen at fixed step boundaries.
- Vehicles and tracks can run across multiple boards, for example down a wall track and across the workbench.
- The current single-board code is simply "a room with one board", so levels stay backward compatible.

### Negative

- The level format needs a `boards` list (deferred until the multi-board milestone; v1 levels are single-board).
- Portal handoffs are new sim logic that must be designed carefully, including energy/velocity transforms between board orientations.
- The camera system grows a room-flythrough mode.

## Alternatives considered

- **Full 3D physics:** rejected. Building in 3D with a mouse or controller is much harder to read, contacts and goals become ambiguous, determinism risk rises, and it would rework the whole build UX.
- **3D visuals around a single board only:** rejected by the user. It can't deliver multi-surface machines or vehicle runs around the room.

## Related

- ADR-0001 (engine, stack, plane lock), which still holds per board.
- `docs/gameplan.md` anti-goals (amended 2026-11-30).
- Backlog: "Multi-board 3D garage room", "Vehicles and tracks".
