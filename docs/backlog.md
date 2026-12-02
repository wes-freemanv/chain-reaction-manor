# Backlog

> Out-of-scope ideas, feature requests, and follow-ups captured during sessions but **not** worked on in the session that captured them. Read at the start of every milestone-creation conversation. Append-only: promoted items get a checkbox tick and a link to the milestone that absorbed them, not a deletion.
>
> If an item turns out to be wrong or no longer wanted, mark it `~~struck through~~` with a one-line reason rather than removing it. Future sessions need to see that it was considered and rejected.

## How to write a backlog entry

```
- [ ] <short title> — <one-sentence description of the desired behavior or change>
  - Source: <session date or user message that introduced it>
  - Rough size: <S | M | L> · Rough value: <S | M | L>
  - Notes: <optional>
```

When promoted: `[x]` + `→ milestone NN-<slug>.md`. When rejected: `~~title~~` + `Rejected: <reason>`.

All entries below come from the original design brief (2026-11-29) and were deferred past the v1 Garage slice.

## Gameplay & features

- [ ] World 2: Archimedes' Courtyard — six simple machines (lever, pulley, wedge, screw, wheel and axle, inclined plane); signature puzzle "lift a boulder with a pebble".
  - Source: design brief 2026-11-29 · Size: L · Value: L
- [ ] World 3: The Clockmaker's Tower — gears, pendulums, escapements; timing goals (bell at t = 12.0 s ± 0.2); pendulum length tuning (T = 2π√(L/g)).
  - Source: design brief · Size: L · Value: L
- [ ] World 4: The Waterworks — fluids, siphons, buoyancy (ρVg), water wheels; slow, analog pacing.
  - Source: design brief · Size: L · Value: M · Notes: deterministic fluid sim is a hard tech problem; needs its own ADR.
- [ ] World 5: The Kitchen Laboratory — candles burning string, ice melting, balloons, baking-soda volcanoes as rate-based timers.
  - Source: design brief · Size: L · Value: M
- [ ] World 6: Edison's Attic — switches, batteries, solenoids, magnets, fans; AND/OR logic from physical parts.
  - Source: design brief · Size: L · Value: L
- [ ] World 7: The Menagerie — hamster wheel, bird after seed, cat after laser dot; seeded stochastic behavior; Robustness matters most here.
  - Source: design brief · Size: L · Value: M · Notes: animal randomness must come from the seeded PRNG to keep determinism.
- [ ] World 8: The Observatory — gravity-flip zones, low-g pockets, time-dilation fields, portals.
  - Source: design brief · Size: L · Value: M
- [ ] World 9: The Grand Exposition — multi-room megamachines using every part family.
  - Source: design brief · Size: L · Value: L
- [ ] Ending sequence — one button fires every room's player-built solution in sequence as one cinematic chain.
  - Source: design brief · Size: L · Value: L · Notes: needs a stored best solution per room + a room-to-room handoff format.
- [ ] Discovery "Eureka!" unlocks — part combinations (counterweighted lever flinging a ball → Trebuchet; water wheel + gear train → Mill) unlock compound parts.
  - Source: design brief · Size: M · Value: L
- [ ] Blueprints — save any sub-assembly as a reusable custom part.
  - Source: design brief · Size: M · Value: L
- [ ] Gradual tool unlocks — slow-mo/scrubber → ghost trajectories → force vectors + energy graph → placeable sensor probes.
  - Source: design brief · Size: M · Value: M · Notes: v1 ships scrubber/slow-mo/energy ribbon unlocked from the start; gating comes later.
- [ ] Extra materials: magnetized steel (and later families' materials).
  - Source: design brief · Size: S · Value: M
- [ ] Inventor's Notebook codex — sketched entries on the physics and on inventors (Archimedes, Huygens, Faraday, Rube Goldberg), filled in through play.
  - Source: design brief · Size: M · Value: M
- [ ] Cosmetics — workshop themes, part skins, signature end-of-machine "flourish" slot (confetti cannon, tiny flag). Earned only, never sold.
  - Source: design brief · Size: M · Value: S
- [ ] Level type: Fix-it — a broken machine on the board; find the one fault.
  - Source: design brief · Size: S · Value: M · Notes: cheap to add once the level schema supports pre-placed editable parts.
- [ ] Level type: Reverse engineering — watch a 2-second clip of the outcome; build a machine that produces it.
  - Source: design brief · Size: M · Value: M
- [ ] Level type: Synchronization — three goals must fire at the same moment.
  - Source: design brief · Size: S · Value: M
- [ ] Level type: Constraint challenges — "no part touches the floor", "one energy source", "every room", "under 40 cost".
  - Source: design brief · Size: S · Value: M
- [ ] Level type: Relay — start from a defined input (ball at set speed/angle); online async chains later.
  - Source: design brief · Size: M · Value: M
- [ ] Contraption boss levels — five-stage megamachine, each stage a puzzle, finale runs all in one shot.
  - Source: design brief · Size: L · Value: L
- [ ] Checkpoint flags — re-run a long chain from a mid-stage checkpoint.
  - Source: design brief · Size: M · Value: M · Notes: builds on scrubber snapshots.
- [x] Sandbox mode with every unlocked part. → milestone 07-freestyle.md (Freestyle mode, reuses the level builder).
  - Source: design brief; user 2026-11-30 ("a freestyle option for players to create their own devices") · Size: M · Value: L

- [ ] Gamepad orbit in rooms — orbit the room camera from the pad (right stick with a modifier); keyboard and mouse only in milestone 12.
  - Source: milestone 12 scope (2026-12-02) · Size: S · Value: S
- [ ] 3D-ready parts for rooms — cup front/back walls, side rails on chutes, and a thin wall/guide part (planks can only tilt about one axis, so they can't stand as walls).
  - Source: milestone 12 (2026-12-02) · Size: M · Value: M
- [ ] Undo / redo in build mode — Ctrl+Z / Ctrl+Y (gameplan controls table), not bound on gamepad in v1.
  - Source: milestone planning 2026-11-29 (deferred out of milestone 02) · Size: S · Value: M
- [ ] Remappable bindings + Steam Input support.
  - Source: milestone planning 2026-11-29 (deferred out of milestone 03) · Size: M · Value: M · Notes: belongs with the Electron/Steam milestone.

- [ ] Sim `contact` events — emit contact events (Rapier collision events) from the sim, for audio, the energy ribbon and chain-link scoring.
  - Source: milestone 02 planning 2026-11-29 (deferred from milestone 02) · Size: S · Value: M · Notes: enabling `ActiveEvents` changes collider flags, which changes the world snapshot, so the milestone 01 golden hash must be regenerated deliberately in the same change.

- [ ] Vehicles and tracks: unlockable 1:64 toy race cars, named "Vehicle" in game (no trademarked names), moved by gravity only, on snap-together tracks (straight, curve, loop, jump, launcher ramp), able to cross boards through handoff portals.
  - Source: user 2026-11-30 ("unlockable hotwheels sized race cars (only controlled by gravity) and tracks later in the game") · Size: L · Value: L
  - Notes: a compound rigid body (chassis + 4 wheel colliders, low rolling resistance). Depends on milestone 04 materials.
  - Update 2026-12-02: deferred as an add-on until the core gameplay is complete, at the user's request; no longer a room unlock.
  - Update 2026-12-01: Vehicles were briefly planned as a later room's unlock. A 2.5D prototype was paused when the user redirected to rooms. Its design notes: one rigid body with frictionless wheels plus rolling resistance; loops use contact-filter hooks so the return half doesn't block the entry. Full 3D removes the loop problem, since a loop's return can sit offset in depth.
- [ ] ~~Multi-board 3D garage room: the Garage rendered as a full 3D room made of several 2.5D boards, with a camera flythrough between them and deterministic handoff portals.~~
  - Source: user 2026-11-30 ("eventually build into a whole 3D room") · Size: L · Value: L · Notes: ADR-0002.
  - Rejected 2026-12-01: superseded by full 3D rooms (ADR-0003), the user's choice.

### Rooms (user 2026-12-01: "break the gameplay into rooms", ADR-0003)

The Garage's 2.5D levels are the tutorial. After it, the manor is a series of full 3D rooms, each with its own goal and unlocks. Planned order: the framework pieces first, then a simple first room. Add-ons (Vehicles, themed showpiece rooms) wait until the core gameplay is complete (user 2026-12-02).

- [x] 3D room framework: full 3D physics (`dims: 3` levels), a deterministic 3D golden fixture, and the timeline and director camera working in 3D. → milestone 12-3d-room-framework.md
  - Source: user 2026-12-01 ("3 Dimensional layout … width, height, and depth" + time) · Size: L · Value: L
- [x] Top-down build camera with focus areas: building starts from above; jump between named focus areas; limited tilt and zoom; 3D surface snap so depth comes from the surface under the cursor; yaw rotation first. → milestone 12-3d-room-framework.md
  - Source: user 2026-12-01 ("while building the view starts from above, and can be adjusted to areas of focus") · Size: M · Value: L
- [ ] Multi-step room goals: a recipe-card checklist of goal steps, each a deterministic trigger, all ticked for Works.
  - Source: user 2026-12-01 ("each room should have its own goal") · Size: M · Value: L
- [ ] First room: proves 3D building with a simple everyday goal. The room is picked in its milestone planning.
  - Source: user 2026-12-01 (chose "simpler first room") · Size: M · Value: L
- [ ] ~~Kitchen room, "Breakfast": cook an omelet. Turn on the stove eye, add butter, sauté peppers and onions, crack a few eggs, flip the omelet, and get it onto a plate.~~
  - Source: user 2026-12-01 · Size: L · Value: L
  - Notes: needs state-change rules (heat, melting, cracking, cooking, flipping). The user wants to design these together in a level-builder session: "let's discuss this later with the level builder". Toy-like state changes were suggested over fluid simulation.
  - Rejected 2026-12-02: withdrawn by the user ("you can undo what I said about the omelette … we can always come back to add-ons after the gameplay is complete").

- [ ] Room unlocks: completing a room unlocks new materials and new parts for later rooms and Freestyle. (Vehicles were removed from this item on 2026-12-02 and are now an add-on.)
  - Source: user 2026-12-01 ("yes to all three … as long as it's functioning and workable and/or fun. Don't add unnecessary items") · Size: M · Value: L
  - Notes: every unlock must earn its place in a playtest; nothing filler.
- [ ] Make it a lot more fun: overall fun pass driven by playtests (tracked through the playtest ACs of milestones 04 and 05, then `/design-game`).
  - Source: user 2026-11-30 · Size: M · Value: L
- [x] Spring/bumper, funnel, curved chute, bell/cup goals → milestone 05-fun-parts-and-goals.md
  - Source: gameplan v1 parts list; ordering confirmed by user 2026-11-30 · Size: M · Value: L

- [ ] Near-misses: the 4th Spectacle term and the near-miss replay (a moving body passing close to a goal or part edge without touching).
  - Source: gameplan scoring rules; deferred from milestone 10 (2026-12-01) · Size: M · Value: M

## Online (post-v1)

- [ ] Weekly community challenges with separate Elegance / Spectacle leaderboards.
  - Source: design brief · Size: L · Value: M · Notes: needs a backend + server-side replay verification (deterministic re-sim).
- [ ] Global Chain event — thousands of player machines linked end-to-end in one relay.
  - Source: design brief · Size: L · Value: M
- [ ] Online async relay chain-building.
  - Source: design brief · Size: L · Value: M

## Polish & juice

- [ ] Audio milestone — the rest of the gameplan's physics-driven sound: impacts (needs sim `contact` events), rolling loops, the cup's goal-hit flourish, medal fanfare, music. The bell ding already exists (`src/audio/`, milestone 05). Captured 2026-11-30.
- [ ] Bell rings on every strike — the ding plays once per run because `goalHit` fires once; later hits on the bell are silent. Captured 2026-11-30 while adding the ding.

- [ ] Renderer warm-up before the first Run — pre-compile shaders (`renderer.compile`) and let a few frames settle so the first run never hitches. User saw a brief hitch during initial page load in the milestone 01 playtest.
  - Source: milestone 01 playtest 2026-11-29 · Size: S · Value: S

- [ ] Gamepad rumble / haptics scaled by impact impulse.
  - Source: milestone planning 2026-11-29 (deferred out of milestone 03) · Size: S · Value: S

- [ ] Full `/design-game` visual pass — smooth, visually satisfying presentation (user request 2026-11-29). Planned as a dedicated milestone after the core loop is playable.
  - Source: user message 2026-11-29 · Size: M · Value: L
- [ ] Steam integration — achievements per medal/seal, overlay via steamworks.js.
  - Source: platform decision 2026-11-29 · Size: M · Value: M

## Tech & refactors

- [ ] Custom 2D XPBD solver fallback — only if Rapier deterministic build fails cross-browser golden-hash test (ADR-0001).
  - Source: ADR-0001 · Size: L · Value: conditional

## Tooling & QA

- [x] In-game level editor for authoring levels (dev-only first). → milestone 06-dev-level-builder.md
  - Source: ADR-0001 consequences; user 2026-11-30 ("a level builder, so we can vibecode each level together") · Size: M · Value: L

## Open questions

- [ ] Spectacle score weights and per-level thresholds — resolve by playtesting in the scoring milestone.
- [ ] Undo/redo binding on gamepad.

## Open questions

- [ ] Safari / WebKit determinism — does the Rapier deterministic build match the golden hash in Safari? There is no Mac on the dev machine, so milestone 01 tests Node + Chromium + Firefox only.
  - Source: milestone planning 2026-11-29 · Size: S · Value: M · Notes: needs a Mac (or WebKit via Playwright on Linux as a partial proxy). Must be resolved before itch.io launch promises cross-browser replay codes.
