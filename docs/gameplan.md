# Chain Reaction Manor

## Pitch

Make a simple thing happen in the most delightful way you can. Chain Reaction Manor is a deterministic 2.5D physics puzzler about building Rube Goldberg machines in a dead inventor's mansion. Every level rewards two opposing kinds of mastery: the engineer's **Elegance** (cheap, efficient, robust) and the showman's **Spectacle** (long, varied, surprising chains of energy transfer).

**Hook:** most physics puzzlers reward the shortest path from A to B. This one scores Elegance and Spectacle separately and keeps them in tension, so every level can be replayed to chase the other medal, and players naturally sort into two camps.

## v1 scope: "The Garage" vertical slice

v1 contains **World 1 (The Garage) only**. It proves the core loop and every load-bearing system, and leaves no content stubs.

- **8–10 levels** following the four-beat rhythm: Introduce → Develop → Twist → Master (capstone).
- **Parts (gravity family plus a taste of elastic):**
  - Balls: wood, steel and rubber; **golf ball**; **ping-pong ball** (added 2026-11-30).
  - Also: ramp/plank, domino, funnel, chute/curved track, spring/bumper, and fixed level props (shelves, walls).
  - Level goal objects: bell, cup, button, plant pot.
- **Materials:** wood, steel, rubber, ice and felt, each with its own friction, bounce and rolling resistance. Swapping a material is a real decision. Golf balls (urethane) and ping-pong balls (celluloid) have fixed materials. See *Materials* below and [milestone 04](milestones/04-materials-and-ball-family.md).
- **Systems:** build mode, Run, instant Reset, timeline scrubber with slow-mo, energy ribbon overlay, Works/Elegance/Spectacle medals, Robustness seal, near-miss replay, hint ghost, optional snap-to-grid, replay/share codes, save progress locally.
- **Narrative:** a light touch. The Garage is the first room of the mansion and comes back to life (lights on, machinery idling) as levels are solved.

Everything else in the full design (worlds 2–9, blueprints, discovery unlocks, online play, etc.) is recorded in [`backlog.md`](backlog.md) and is **out of scope for v1**.

## Materials

Like-on-like targets below. Mixed pairs combine multiplicatively from per-material square-root coefficients, so they land between the two. Rolling resistance is a constant deceleration c_rr·g (gravity-based), so on smooth surfaces gravity does the driving.

| Material | Feel | Friction | Bounce | Rolling resistance | Notes |
|---|---|---|---|---|---|
| Wood (sanded smooth) | honest, middling | medium | medium-low | very low (balls roll freely; playtest 2026-12-01) | default for most parts |
| Steel | heavy, clinks | medium-low | medium | very low | dense: plows through light parts |
| Rubber | grippy, bouncy | high | high | medium | |
| Ice | slippery | very low | low | almost none | anything slides on it |
| Felt | dead, grabby | high | very low | very high | stops balls fast |
| Golf (fixed) | zippy | medium | high | low | r 21 mm, ~46 g |
| Celluloid / ping-pong (fixed) | floaty | medium | high | low | r 20 mm, 2.7 g, hollow, air drag. Drifts and gets shoved around by heavier parts |

## Later in the game (post-Garage; see backlog)

- **The manor as full 3D rooms** ([ADR-0003](architectural-decisions/0003-full-3d-rooms.md), user 2026-12-01): after the 2.5D Garage tutorial, each room is a full 3D physics space (width, height and depth, plus time through the run timeline).
  - Building starts from a top-down view that moves to focus areas.
  - Each room has its own multi-step goal (the user's example: cook an omelet for breakfast).
  - Each room unlocks new materials, new parts and, in a later room, Vehicles, but only items that work well and are fun.
  - The first room is a simpler one that proves 3D building. The Kitchen comes after.
- **Vehicles and tracks:** unlockable 1:64-scale toy race cars, called **Vehicles** in game. Original designs, powered only by gravity, running on snap-together tracks (straights, curves, loops, jumps) and able to hand off between boards.
- **Level builder** (dev tool first, [milestone 06](milestones/06-dev-level-builder.md)): we author levels in game and export level files to co-edit.
- **Freestyle mode:** players build their own devices with every unlocked part, reusing the level builder.

## Core gameplay loop

1. **Observe:** the level shows a goal (ring the bell, drop the ball in the cup), fixed parts, an energy source (usually a ball on a ledge or a pre-wound spring) and an inventory tray with part counts and costs.
2. **Build:** place, rotate and swap the material of parts on a 2.5D board (a 3D-rendered workshop, with physics locked to a single plane).
3. **Simulate:** press Run. Watch the machine play out. Scrub the timeline, slow down, pause.
4. **Iterate:** Reset is instant and every part returns exactly to where it was placed. Failures are quick, readable and funny. A near-miss replay highlights the closest point to success.
5. **Score:** on success the game awards medals on three separate axes, runs the Robustness test, and saves the replay locally (exportable as a code).

## Game rules

- **Determinism:** the sim runs at a fixed 120 Hz step. The same build gives the same result every run on every machine. Rendering is interpolated and never feeds back into the sim.
- **The 2.5D plane:** every dynamic body is locked to the board plane (Z translation locked, rotation only about Z). Parts are 3D meshes with depth for visual readability only.
- **Run phase:** while running, the player can't edit parts. They can only pause, scrub, slow down or reset.
- **Goal triggers:** each level defines 1+ goal sensors (e.g. "bell struck with impulse > X", "ball rests in cup for 0.5 s"). Works is awarded when all goals fire within the level time limit (generous, e.g. 60 s sim time, and never shown as a countdown).
- **Inventory:** each part type has a count limit and a cost. Some levels allow unlimited parts but still count cost for Elegance.
- **Medals (independent, all optional except Works):**
  | Medal | Rule (v1 tuning, per level) |
  |---|---|
  | **Works** | All goals achieved. |
  | **Elegance** | Total part cost ≤ the level's elegance budget **and** energy sources used ≤ the minimum. |
  | **Spectacle** | Spectacle score ≥ the level threshold. Score = distinct transfer types × w₁ + chain links × w₂ + total airtime × w₃ + near-misses × w₄. |
- **Robustness seal:** after Works, the game re-runs the machine 20× headless with ±2% seeded jitter on part positions and masses. All 20 succeed → seal. Jitter seeds are fixed per level so the seal itself is deterministic.
- **Chain link / transfer:** a "link" is recorded when energy passes from one part to a *different* part through a contact (impulse above threshold). Its transfer type comes from the energy forms before and after (e.g. gravitational → kinetic, kinetic → elastic).
- **Near-miss:** a dynamic body passes within a small distance of a goal sensor or a part edge without contact while carrying significant kinetic energy.

## Win / lose conditions

- **Level win:** Works medal. Elegance, Spectacle and Robustness are optional mastery goals.
- **No lose state:** there are no lives and no countdown. A run that doesn't reach the goal simply ends: the sim settles or the generous time cap is reached, and a funny near-miss replay plays.
- **Progression:** levels unlock in order. The next level unlocks on Works. The capstone level unlocks after Works on all prior Garage levels. Medals are tracked per level and persist locally.

## Controls

The input must feel **snappy and precise**. Mouse/keyboard and gamepad are both first-class, and hot-swapping between them is seamless (the UI prompts switch to match the last-used device).

| Action | Mouse + Keyboard | Gamepad (Xbox layout; PS mapped equivalently) |
|---|---|---|
| Move cursor | Mouse | Left stick (soft-snap cursor that magnetizes to nearby parts/attach points) |
| Pan camera | Middle-drag or WASD | Right stick |
| Zoom | Scroll wheel | LT/RT held + right stick Y, or D-pad up/down |
| Pick part from tray | Click tray item / number keys 1–9 | D-pad left/right to cycle tray, A to pick |
| Place / grab / move | Left-click / drag | A |
| Rotate | Q / E (coarse 15°), Ctrl+scroll (fine) | LB / RB (coarse), LT / RT (fine) |
| Disable grid snap | Hold Shift | Hold Y |
| Swap material | Tab / right-click menu | X (radial menu) |
| Delete part | Delete / Backspace | B (while holding) or X-menu |
| Run / Pause | Space | Start |
| Reset | R | Back/View |
| Scrub timeline | Drag scrubber, or , / . to step | LT/RT while paused |
| Slow-mo toggle | T | Y while running |
| Energy ribbon toggle | V | R3 |
| Undo / Redo | Ctrl+Z / Ctrl+Y | (v1: not bound) |

Placed parts ease into position with small spring animations. The cursor and selection give constant visual feedback (hover glow, valid/invalid placement tint).

## Art style

**Warm workshop 3D.** Soft-lit, low-poly, code-built 3D parts with a toy-like quality.

- **Perspective:** fixed side-on camera looking at the board plane, with a slight perspective tilt for depth. Pan and zoom only, no free orbit.
- **Palette:** warm wood (honey and walnut), brushed brass and copper, deep green felt, cream paper labels, with a cool steel accent. The background is a dim garage interior (pegboard, tool silhouettes) slightly out of focus.
- **Lighting and post:** one warm key light with soft shadows, ambient fill, subtle bloom on brass highlights and glowing goals, gentle depth of field on the background, and vignette.
- **Energy ribbon overlay:** flowing translucent ribbons color-coded by energy form (gravitational, elastic, kinetic). Heat shimmer and sparks show friction and collision losses.
- **Juice (driven by /design-game):** spring-eased placement, impact dust/sparks scaled by impulse, slow-mo flourishes on goal hit, medal reveal animations, a room "coming alive" sequence on level clear. Everything must stay smooth at 60 fps.
- **Readability rule:** parts are visually distinct by silhouette *and* material, and the energy ribbon never obscures the goal.

## Audio direction

**Procedural Web Audio, driven by physics.** No asset files.

- Collision SFX are synthesized per material pair (wood knock, steel clink, rubber thud) with volume and pitch scaled by impact impulse.
- A rolling loop's pitch and volume follow angular velocity.
- A **chain chime** rises in pitch with each successive chain link, so a long machine literally plays a rising melody.
- A goal-hit flourish sounds on success, and a short medal fanfare plays for each medal.
- Music: a light, jazzy music-box/workshop loop that ducks under SFX during runs.

## Player goals

- **Short term (per session):** solve 3–6 levels and chase an Elegance or Spectacle medal on a favorite.
- **Long term:** earn Works on every Garage level and bring the room fully back to life, then collect all medals and Robustness seals. Share clever or ridiculous machines via replay codes.

## Anti-goals

- **Not a physics textbook.** No text-box tutorials. Teaching happens through level layout. Physics explanations live only in the optional Inventor's Notebook (post-v1).
- **No timers or fail states.** No visible countdowns, lives or punishment. Failure is only ever funny and informative.
- ~~Not free-form 3D physics.~~ Changed 2026-12-01 ([ADR-0003](architectural-decisions/0003-full-3d-rooms.md)): rooms use full 3D physics, and the Garage stays the 2.5D tutorial. Still no free-flying camera while building: the top-down view moves between focus areas.
- **No non-deterministic shortcuts.** Nothing random in the sim, and no frame-rate-dependent physics. If a feature can't be deterministic, it doesn't ship.
- **v1 has no online services.** No accounts, servers or live leaderboards.

## Target session length

Levels take **2–10 minutes**. A sitting is 3–6 levels (~20–40 minutes).

## Platforms

Browser (itch.io) **and** desktop (Steam via a desktop wrapper) from the start. See [ADR-0001](architectural-decisions/0001-engine-and-stack.md).

## References

- *The Incredible Machine* / *Contraption Maker*: the genre's foundations (inspiration for genre conventions only; no recreation).
- *Poly Bridge*: build/simulate/iterate rhythm and budget scoring.
- *Opus Magnum* (Zachtronics): multi-axis scoring histograms that produce two camps of mastery.
- *Human Resource Machine*: tutorial-light teaching through level design.
- Real-world Rube Goldberg machines and OK Go's "This Too Shall Pass" video, for Spectacle energy.

## Open questions

- Exact Spectacle weights (w₁–w₄) and per-level thresholds. Resolved by playtest tuning in the scoring milestone.
- Whether the Rapier deterministic build holds bit-exact across Chromium (Electron) vs Firefox/Safari web builds. **Must be verified by a cross-browser determinism test in the first engine milestone.** If it fails, the fallback is documented in ADR-0001.
- Replay-code format and maximum length (target: < 2 KB base64url for a typical Garage machine).
