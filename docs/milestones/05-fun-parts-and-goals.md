# Milestone 05: Player can build a machine with springs, funnels and chutes that rings a bell

## Status

planned

## Objective

Give the player the rest of the Garage's "fun" parts and a reason to build: goals. Springs/bumpers add the first elastic energy, funnels gather stray balls, and curved chutes turn a drop into a sweeping run. A bell and a cup become level goals that fire a `goalHit` event, and a run that fires every goal earns **Works**. Without goals there are no real levels for the level builder (06) to author.

## Scope

- Parts, file-per-part, with materials from milestone 04:
  - **Spring/bumper:** a static bumper that adds restitution > 1 via a deterministic impulse.
  - **Funnel:** a static V of two planks.
  - **Curved chute:** a static arc built from short segments, using the angle table.
- **Goal objects:**
  - **Bell:** fires when struck with an impulse above a threshold.
  - **Cup:** fires when a ball rests inside it for 0.5 s.
  - Goals are sensors, using deterministic contact checks in ID order.
- **Events:** `goalHit`, and `runEnded` carries `works: boolean`. A minimal HUD "Works!" banner.
- **Levels:** `LevelDef.goals`. `garage-test` gets a bell.

## Out of scope

- Elegance/Spectacle medals, the Robustness seal, chain-link scoring (scoring milestone).
- Juice for the goal hit: slow-mo flourish, medal animation (`/design-game`).
- Bell sound (audio milestone).

## Dependencies

- **Depends on:** milestone 04.
- **Blocks:** milestone 06 (the builder places goals and these parts).

## Acceptance criteria

- [ ] A ball dropped on a spring bumper rebounds higher than it fell from (bounded) — test: `tests/determinism/fun-parts.test.ts::bumper`
- [ ] Balls dropped anywhere over a funnel's mouth exit through its neck — test: `tests/determinism/fun-parts.test.ts::funnel`
- [ ] A ball entering a curved chute leaves along its exit tangent — test: `tests/determinism/fun-parts.test.ts::chute`
- [ ] The bell fires `goalHit` once above the impulse threshold, and the cup fires after 0.5 s of rest — test: `tests/determinism/goals.test.ts`
- [ ] `runEnded.works` is true only when every goal fired — test: `tests/unit/run-end.test.ts::works`
- [ ] The parts are fun to combine — verified by user playtest

## Exit condition

User builds a machine in `garage-test` that rolls a ball through a chute and off a bumper into the bell, presses Space, and sees "Works!".

## Test plan

Red-first tests above. Regression: `npm test` (the golden hash is unchanged) and `npm run test:browser`.

## Notes

Exact bumper boost and bell threshold get tuned in playtest.
