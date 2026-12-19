# Plan: cars pull over for rescue sirens

2026-12-19

## Goal

When the rescue sirens start, every city car slides over to the curb, brakes and waits, so the rescue crew drives in and parks without passing through any car. It is a small change in `TrafficSystem` (about 60 lines) plus one bus subscription, and the rescue timeline only gains a short lead-in.

What the player sees:

1. The siren sounds and the cars glide to the curb within about 0.8 s.
2. Then the crew starts its drive-in down the middle of the road.
3. Cars stay parked at the curb through the rebuild, line-up, honk and results screen.

Done when:

- [ ] In 5 rescues on each level, no rescue vehicle visibly overlaps a city car during drive-in or line-up.
- [ ] No new cars spawn while the rescue runs.
- [ ] Skip still ends the rescue cleanly, and the next level's traffic drives normally.
- [ ] `npm run typecheck`, `npm test` and `npm run build` are green.

## Why cars drive through the crew today

The cars and the rescue crew never check for each other.

- **Rescue vehicles are display-only.** They are `Actor`s placed by `RescueSequence.update`. They have no physics body and are not on the road network.
- **Cars only check other cars.** `TrafficSystem` brakes for a car ahead (`blockedAhead`), a busy road ahead (`nextEdgeEntryBlocked`) and an intersection held by another car. Nothing else stops them.
- **Traffic keeps running.** `Game.update` calls `traffic.update(dt)` in every state, including `rescue` (`src/game/Game.ts:991`).
- **The crew fills both lanes.** Each rescue vehicle drives down the road's centre line at `RESCUE_SCALE = 1.7`. The fire engine is 2.35 m × 1.7 ≈ 4.0 m wide, so it reaches 2.0 m either side of the centre line. A car's lane centre is only 1.4 m out (`LANE_OFFSET`), so they overlap.
- **The drive-in starts very fast.** Position comes from `easeOutCubic` over 3.5 s from 70 m back, so a vehicle starts at about 60 m/s. It can cross an intersection in its first second.

## Design: pull over and stop

`TrafficSystem` gets one system-wide `yielding` flag and one new number per car: its current distance from the road's centre line. When the flag is on, each car eases that distance out to the curb and its speed down to zero, both smoothed by the pure helper `pullOverStep` (see Tests).

### Changes in `src/systems/TrafficSystem.ts`

1. **`CarState.lat`**: the car's current distance from the centre line in metres. It starts at `LANE_OFFSET` in `initCar`.
2. **`lanePoint(from, to, d, out, lat = LANE_OFFSET)`**: takes that distance as an extra argument instead of always using `LANE_OFFSET`. The straight-road branch of `updateCar` passes `st.lat`. `beginTurn` keeps the default, so turn curves don't change.
3. **`yielding` flag**: `false` after `load()`; set to `true` by the `rescueStarted` event (see Wiring).
4. **Speed in `updateCar` while yielding**:
    - A car on a straight road gets target speed 0 and curb distance `PULL_OVER_OFFSET`. Both ease there at `YIELD_EASE_RATE`.
    - A car already turning keeps its normal speed and finishes the turn. It can't pull over on a curve, and on the next road it falls into the straight-road case.
    - A car waiting at an intersection never starts a turn. It pulls over where it stands, just outside the intersection.
5. **Angle toward the curb**: while `lat` is changing, add a small angle toward the curb to `rotY`, so the car looks like it is steering over. Without it the car slides sideways. The angle is `clamp(latSpeed / max(speed, 1), -YIELD_STEER_MAX, YIELD_STEER_MAX)`.
6. **Respawns paused**: while `yielding` is on, skip the respawn block in `update()` entirely. No timers are added and none run down.
7. **Back to normal**: `load()` resets `yielding = false` and every car starts in its lane. Cars stay at the curb through the results screen. Pulling back out after the rescue is a later step (see Follow-ups).

### Why 3.2 m from the centre line

The fire engine reaches 2.0 m from the centre line, and a car is 1.8 m wide (0.9 m each side of its centre). With a 0.3 m gap the car's centre must be 3.2 m out. The road is 6 m wide (`ROAD_W`, 3.0 m each side), so a pulled-over car rests with 1.1 m over the sidewalk. That reads as "up on the curb", which suits toys.

### No allocations

`lat` lives on `CarState` and the steering angle is computed inline. Nothing new is created each frame.

## Wiring

Traffic listens for the existing `rescueStarted` event, so `RescueSequence` and `TrafficSystem` still never import each other. This follows the CLAUDE.md rule that systems talk through the event bus.

- **`src/game/Game.ts:156`**: construct it as `new TrafficSystem(this.scene, this.bus)`.
- **`TrafficSystem` constructor**: `bus.on('rescueStarted', () => { this.yielding = true; })`. Both objects live as long as `Game`, so it never needs to unsubscribe.
- **`RescueSequence.start`**: add `YIELD_LEAD_S` to every crew member's `delay` (`delay: YIELD_LEAD_S + i * 0.25`). The siren and the `rescueStarted` event fire at t = 0, cars get 0.8 s to clear the lane, then the first vehicle moves. This is the only rescue timing change: water spray, the rubble sweep and the rebuild keep their times, and the fire engine parks 0.8 s later than now (t = 4.3 s).
- **No new events.** If traffic later needs to pull back out on cue, add a `rescueParked` event then.

A direct call such as `this.traffic.yieldForSirens()` in `Game.finishBonus` would also work. The bus is the convention, though, and the event already exists.

## What the build changed from this plan (2026-12-19)

Measuring the real models (`halfWidth()` in `logic/pullOver.ts`) showed the 3.2 m figure above does not clear the crew:

- At scale 1.7, the fire engine's **wheels** reach 2.25 m from the centre line, not 2.0 m. The crane truck reached 2.42 m and the space rover 3.47 m (its sweeper brushes stuck out sideways).
- Cars are wider than their 1.8 m footprint once wheels count: 2.1–2.36 m, and the bus and fuel truck 2.5–2.56 m.
- A building can sit about 4.2 m from the centre line, so cars can't simply pull over further.

So the build:

1. Lowers `RESCUE_SCALE` from 1.7 to **1.5**. The crew is about 12% smaller.
2. Tucks in the rover's wheels and brushes and the crane truck's wheels, so every ground rescue vehicle is at most **1.36 m** half-width below car height (`CREW_HALF_W`, checked by a test that builds each model). The Helper Bot robot's raised arms pass over cars and don't count.
3. Replaces the single `PULL_OVER_OFFSET` with a **per-car curb distance**, `pullOverLat(halfWidth) = min(CREW_REACH_M + 0.15 + halfWidth, CURB_LIMIT_M − halfWidth)`. That comes to 3.2 m for a small car and 3.47 m for a bus, so a bus's outer edge stays under 4.8 m. The width is measured once per car when the level loads.

`YIELD_EASE_RATE`, `YIELD_STEER_MAX` and `YIELD_LEAD_S` are as planned. The overlap counter uses `RESCUE_OVERLAP_CHECK_M` (2.5 m).

## Tuning constants

Four new values go in `src/data/tuning.ts`, under the `// §5.5 moving things` block.

| Constant | Value | What it controls |
| --- | --- | --- |
| `PULL_OVER_OFFSET` | 3.2 m | How far from the centre line a pulled-over car's centre sits (derived above) |
| `YIELD_EASE_RATE` | 6 /s | Smoothing rate for the speed and curb distance; about 0.5 s to cover 95% of the way |
| `YIELD_STEER_MAX` | 0.35 rad | Largest angle toward the curb while pulling over (about 20°) |
| `YIELD_LEAD_S` | 0.8 s | Head start the cars get before the first rescue vehicle moves |

`RESCUE_SCALE` (1.7) is a local constant in `RescueSequence.ts` and `PULL_OVER_OFFSET` depends on it. Move it into `tuning.ts` too, with a comment linking the two.

## Edge cases

Most cases need no extra code. Two need checking in the running game: cars waiting at an intersection, and props at the roadside.

| Case | What happens | Extra code |
| --- | --- | --- |
| Car mid-turn when the siren starts | Finishes the turn at normal speed (about 1 s), then pulls over on the next road | None |
| Car in a dead-end turnaround | Counts as turning: finishes the loop, then pulls over | None |
| Car queued behind another car | Car-ahead braking (`blockedAhead`) still applies; the whole queue slides to the curb together | None |
| Car waiting at a level crossing | Already stopped; just slides to the curb | None |
| Car carried by the UFO | `catastrophes.clear()` in `finishBonus` drops it before `rescue.start`; it lands and pulls over | None |
| Broken car | Not updated (`alive` is false); its debris is removed by the rescue's rubble sweep | None |
| Hover car (Robot City) | Same sideways move; height unchanged; same 1.8 m width | None |
| Construction site loop vehicles | Not on roads, so `updateSite` ignores the flag | None |
| Skip button | `skip()` ends the rescue; cars stay at the curb until the next `load()` | None |
| Car waiting at an intersection while the crew crosses it | Front bumper sits 2.0 m from the crossing road's centre line, the same distance as the crew's side. They touch but don't overlap. | Check in game. If it shows, yielding cars stop 1 m short of the intersection when they still can. |
| Prop at the roadside (lamp, bus shelter) | A pulled-over car's outer edge is 4.1 m from the centre line. `src/city/CityGenerator.ts:250` keeps something 4.2 m clear, but which props that covers needs confirming. | Check in game on all 5 levels |

## Tests and verification

The pull-over maths moves into a pure helper so it can be unit tested. The rest is checked in the running game.

### Unit tests

New `src/logic/pullOver.ts` exports one pure function, `pullOverStep(car: { lat: number; cur: number }, dt) → steer`. It updates the car's `lat` and `cur` (current speed) in place and returns the steering angle, so nothing is created per frame. It does its own smoothing (`1 - Math.exp(-YIELD_EASE_RATE * dt)`) because `damp` lives in `core/math.ts`, which imports three, and `src/logic` must stay pure. `TrafficSystem` passes the `CarState` straight in for straight-road cars while `yielding` is on. New `src/logic/pullOver.test.ts`:

- [ ] Starting from `LANE_OFFSET` and `CAR_SPEED`, the car is within 0.05 m of `PULL_OVER_OFFSET` and below 0.1 m/s after 1 s of 1/60 s steps.
- [ ] `steer` never exceeds ±`YIELD_STEER_MAX`, including when the speed is 0.
- [ ] A car already at the curb stays put: same `lat`, speed 0, steer 0.
- [ ] Clearance: `PULL_OVER_OFFSET` minus half the `metal_car` width (from `archetypes.ts`) is at least 2.0 m (half the scaled fire engine) + 0.2 m.

### In the game

- [ ] Add a debug-only counter: each frame of the rescue, count city cars within 2.5 m of any rescue vehicle and keep the highest value. Show it in the `?debug` overlay. To do this, `RescueSequence` exposes its crew positions through a read-only getter.
- [ ] Play each of the 5 levels to the rescue with `?debug&level=<id>`. The counter stays at 0, and the cars visibly glide to the curb before the crew moves.
- [ ] Press skip at random moments 5 times (the SPEC's M8 check). No errors in the console, and the next level's cars drive normally.
- [ ] Run the headless-Chromium smoke run again (menu → rescue → results). No console errors.
- [ ] `npm run typecheck`, `npm test` and `npm run build` are green.

## SPEC.md update, scope and follow-ups

The SPEC changes in the same commit as the code, as CLAUDE.md requires:

- **§5.5 Moving things, Cars bullet**: add "When the rescue sirens start, cars pull over to the curb and wait; no new cars spawn until the next level loads."
- **§2 Core gameplay loop, Rescue and rebuild row**: add "cars pull over" after "Sirens."
- **§13 M8 Done when**: add "no rescue vehicle overlaps a city car".

Not part of this change:

- The crew's drive-in is a straight line from 70 m back, which can leave the road or pass through buildings on short streets. That has been there since v1 and needs its own fix.
- Cars on other streets near the crew's path don't react beyond pulling over. No braking ahead of time (option B).

Follow-ups, in the order they'd help:

1. **Police close the road (option C).** The police car parks at the end of the line-up road with cones, and cars choosing their next road skip it. Worth doing if cars ever pull back out during the rescue.
2. **Pull back out after the honk.** Add a `rescueParked` event. Cars ease back into their lane and drive around the parked crew, which needs C.
3. **Look-ahead braking for anything that moves (option B).** Lets cars also brake for the dinosaur and UFO.
