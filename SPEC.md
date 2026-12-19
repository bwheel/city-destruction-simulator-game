# SPEC — Toy City Kaboom! (working title)

A 3D toy-city smashing game for one very important 2nd grader.

This document is the single source of truth for building version 1. A future Claude Code session should be able to read this file and build the game **milestone by milestone** (see §13). Where this spec gives a number, treat it as a starting tuning value in `src/data/tuning.ts`, not a law. Change it when playtesting says so, and update this file when you do.

---

## Table of contents

1. Overview
2. Core gameplay loop
3. Controls
4. Weapons and catastrophes
5. City and destructibles
6. Scoring and progression
7. Levels
8. Visual and audio style
9. UI and HUD
10. Save system
11. Technical architecture
12. Build and deploy
13. Development plan (milestones)
14. Testing approach
15. Risks and open questions
- Appendix A: Tuning constants
- Appendix B: Resources
- Appendix C: Glossary

---

## 1. Overview

### Pitch

**Toy City Kaboom!** puts a 7-year-old in charge of a bright, chunky toy city made of wooden blocks, die-cast cars and toy trains, and hands them a toy heat ray, a zippy bolt blaster and foam rockets. Click to blast and watch houses pop into bouncing blocks, trains tumble off bridges and cranes topple with a silly *boing*. Fill the Boom Meter to win. Then the good guys arrive (fire trucks, police cars and rescue crews, with sirens and flashing lights) to sweep up and rebuild the city block by block. Every level unlocks something new: bigger weapons and wild catastrophes like a UFO grabber, a wind-up stomping dinosaur, a meteor shower, and a cement mixer that transforms into a giant robot. Nobody gets hurt, nobody loses, and the city always comes back.

### Target player

- **One 2nd grader (age 7–8)** who loves cars, trains, construction, space, dinosaurs, transforming robots and fire/rescue/police.
- Reads only a little. Every instruction must work through **icons, colors, motion and sound**. Text is a bonus, never required.
- Plays on an **old 2015 MacBook Pro running Pop!_OS Linux**, with a **mouse**, in sessions of 10–30 minutes.
- The game calls the player **"PLAYER 1"**. No real name appears anywhere.

### Design pillars

1. **Every click is a delight.** Something fun happens on every click: a puff, a wobble, a boing or a sparkle. No dead clicks.
2. **Toys, not tragedy.** The city is empty toys. Effects are cartoon puffs and confetti, and the rescue crew always rebuilds.
3. **Learn by playing, not by reading.** Pulsing arrows, matching colors, voice blips and jingles. No text walls.
4. **Always growing.** Power grows exponentially and something new unlocks every level or two, with big fanfare.
5. **Smooth and snappy.** A steady 60 fps on an older laptop. A stuttering game feels broken to a kid.

---

## 2. Core gameplay loop

### Minute to minute (the 10-second loop)

1. **Aim.** Move the crosshair over a toy. The cursor tells you right away whether it will work:
   - ✅ the cursor glows the weapon's color: "this will smash!"
   - 🔄 the cursor shows the *right* weapon's icon: "try the other one"
   - 🔒 a padlock: "you need a bigger weapon later"
   - 🛡 a gold shield: a good-guy toy (rescue vehicles and stations), never a target
2. **Click (or hold).** Fire. The toy wobbles on a hit and pops apart into bouncing pieces on a break.
3. **Reward.** Points float up (`+40`), a confetti burst plays and the Boom Meter rises. Quick breaks chain into a **combo** (`x2!`, `x3!`).
4. **Switch.** Hit a blue glass toy with the orange heat ray and you get a *boing*: it wobbles and nothing breaks. The blue bolt button pulses. Click it and the glass shatters into sparkles.
5. **Catastrophe.** A catastrophe button finishes charging, glows and wiggles. Drag it (or click it, then click the city) to drop a UFO grabber, a stomping dino and so on. The camera eases toward the action.

### Per level (about 2–4 minutes)

| Phase | Duration | What happens |
|---|---|---|
| **Intro** | ~4 s | The camera swoops down onto the toy city. Level jingle plays. Voice: "Boom time!" Trains and cars are already moving. |
| **Smash** | 1.5–3.5 min | The player destroys stuff to fill the **Boom Meter** (top center). |
| **Meter full!** | 1 s | Fanfare, a fireworks-style confetti burst, and the meter turns gold. |
| **Bonus time** | 30 s (or tap 🏁) | Keep smashing for extra points. A shrinking golden ring shows the time left (no numbers). A big checkered-flag button lets the player end early. |
| **Rescue and rebuild** | ~15–20 s (skippable after 3 s) | Sirens, and cars pull over. Fire engine, police car and unlocked rescue vehicles drive in, spray water on smoke puffs, vacuum up rubble and rebuild every building block by block with rising "bloop" notes. Vehicles honk and line up. Confetti. |
| **Results** | Player-paced | The score counts up, stars fill in (1–3) and reward cards flip over (new weapon, catastrophe, cosmetic or rescue vehicle). Big ▶ goes to the next level. |

### Across the game

Complete a level → the next level unlocks. Lifetime score keeps rising → weapons, tiers, catastrophes and cosmetics unlock automatically at fixed thresholds (there is no shop and no spending decision). After the finale, every level stays replayable forever for better scores, stars and the last few unlocks.

### No fail states

- No timer runs out, no lives, no "game over".
- If the player is stuck (10 s with no successful hit), the **hint system** points at a breakable target and pulses the right weapon (§9).
- After 4 minutes in a level, catastrophe recharge doubles in speed so the meter always fills.

---

## 3. Controls

Mouse-only, tuned for a **real mouse** (the player uses one: left button, right button, scroll wheel). Click-then-click placement stays as a fallback, which also keeps the built-in trackpad usable.

| Action | Input | Notes |
|---|---|---|
| Fire weapon | **Left click** on the city | Hold the button to auto-fire at the weapon's rate. |
| Switch weapon | **Click a big weapon button** (bottom center) | Three family buttons. Each uses its best unlocked tier automatically. |
| Place a catastrophe | **Drag** a catastrophe button onto the city and release, **or** click the button and then click the city | A ghost preview shows where it lands. Drop it back on the tray (or press the button again) to cancel. |
| Zoom | **Mouse wheel / trackpad pinch**, or on-screen ➕ ➖ buttons | Wheel zooms *toward the cursor*, which doubles as panning. Clamped. |
| Rotate | On-screen ⟲ ⟳ buttons (45° steps, smooth tween) | Right-drag or middle-drag orbits freely (for parents and curious kids; optional). |
| Reset view | Big 🏠 button | Tweens back to the auto-framed default. |
| Pause | Big ⏸ button (top right) | Shows the pause menu: ▶ resume, 🔁 restart, 🗺 level map, ⚙ settings. |
| Optional keys | `1` `2` `3` weapons, `Esc` pause | Never required. |

**Camera defaults ("auto-framed"):** perspective, FOV 45°, pitch ~55° looking down, yaw 45° (isometric-ish), distance fit to the city's bounding sphere. Zoom ranges from 0.4× to 1.2× the fit distance. The camera target is clamped to the city bounds and can never go below ground. During a catastrophe the camera gently eases 20% toward it and returns afterward (it stays fully controllable).

---

## 4. Weapons and catastrophes

### 4.1 The rule of three

The city is built from **basic toys** plus three **restricted materials**. Each has one signature color *and* one surface pattern, so color-blind players can tell them apart too:

| Material | Color family | Pattern | What a 7-year-old sees |
|---|---|---|---|
| **BASIC toys** (`basic`) | Bright glossy primary paint (red, yellow, green, purple, blue) | Two-tone checker | "Toy blocks", like plastic building bricks. **Every weapon breaks them.** |
| **WOOD** | Warm orange / tan | Wood-grain stripes | "Wooden blocks", like toy trains and block houses |
| **GLASS** | Light blue, see-through | Diagonal white shine streaks | "Glass", like windows, domes and greenhouses |
| **METAL** | Silver gray | Round yellow bolt dots | "Metal", like die-cast trucks, cranes and steel bridges |

Each **weapon family** has the same color as the restricted material it beats (its "special weapon"). The weapon button's ring color matches, and a small material swatch sits under each button, next to a small checker block that says "this one breaks basic toys too".

| | 🧸 BASIC | 🟧 WOOD | 🟦 GLASS | ⬜ METAL |
|---|---|---|---|---|
| 🔫 **Lasers** (orange heat ray) | ✅ toasted splinter pop | ✅ **TOAST-POP** | 🔄 boing | 🔄 boing |
| ⚡ **Railguns / "Bolt"** (blue) | ✅ sparkle shatter | 🔄 boing | ✅ **SHATTER** | 🔄 boing |
| 🚀 **Rockets** (silver, yellow fins) | ✅ crumple-pop with bolts | 🔄 boing | 🔄 boing | ✅ **CLANG-BOOM** |
| 🦖 **Catastrophes** | ✅ plain pop | ✅ | ✅ | ✅ (if power is high enough) |
| 🧱 **Falling debris** | small hits only (power 1, capped) | small hits only | small hits only | small hits only |

- **Basic toys** are never a mismatch: any weapon does full damage (minPower still applies, but basic toys are minPower 1). They break in the style of whatever hit them last, so every weapon feels good on them. A basic hit plays a plastic *bonk* and a basic break a bright *pop* with confetti. Level 1 is mostly basic toys ("everything smashes!"), and each later level has more restricted objects (§7), so the rule of three becomes a skill that matters more on every level.

- **Mismatch = 0 damage**, plus the funny feedback: the object does a squash-and-wobble, a *boing* plays, a little 🔄 bubble with the correct weapon's icon pops out of it, and the correct weapon button pulses once. After the same mismatch 3 times in a row, a voice says "Try blue!" (or orange or silver).
- **Kid logic** (for the voice and visuals, not text): the laser is hot, so wood gets toasty and pops apart (wood can burn). A super-fast bolt cracks glass, like a pebble hitting a window. A rocket's big boom knocks metal flat.
- **"Burning" is cartoon only.** Where the heat ray touches wood, the spot glows orange, darkens a shade ("toasted"), and puffs small white cartoon smoke and orange sparkles. When it breaks, the blocks fly off toasted. There are **never flames** (see §8.3).
- **Catastrophes bypass the rule** (they hit every material) but are limited by **charge time** and by **power** (see gating below). That is their job: big spectacle on a cooldown.
- **Debris crush:** pieces that fall hard onto another object deal a small amount of damage to any material (capped at 20 per impact, power 1). Collapsing a wooden house onto a metal car can squash the car. This makes chain reactions feel alive without breaking the rule for big objects.

### 4.2 Power and gating

Every damage source has a **power** (1–4) and every object has a **minPower** (1–4, default 1). If `power < minPower`, damage is 0 and the cursor shows 🔒. Hitting it plays a "clunk" plus a tiny locked-padlock jingle.

- Weapon power = its tier (1, 2 or 3).
- Catastrophes have their own power (2–4, see the table).
- Some special objects are gated so that later unlocks have a purpose. Example: the Robot City **Mega Tower** is minPower 4, and only Mixer Bot can topple it.

### 4.3 Weapons table (v1: 9 weapons, 3 families × 3 tiers)

"Unlock at" is the **lifetime score** (★). Tiers within a family *replace* each other on the button (always the best one). Damage is ×4 per tier. Area grows too.

| ID | Name (voice / tooltip) | Family | Tier | Unlock at ★ | Power | Damage / hit | Rate | Area of effect | Visual | Effective vs |
|---|---|---|---|---|---|---|---|---|---|---|
| `laser1` | Ray Zapper | Lasers | 1 | **0 (starter)** | 1 | 8 | 5 /s | hitscan, r = 1 m | Orange heat beam from a chunky toy ray gun at the screen's bottom edge. The hit spot glows and toasts, with orange sparkles. | WOOD |
| `laser2` | Wide Zapper | Lasers | 2 | 4,500 | 2 | 32 | 5 /s | hitscan, r = 2 m | Thicker orange-yellow beam, bigger glow | WOOD |
| `laser3` | Rainbow Beam | Lasers | 3 | 45,000 | 3 | 128 | 5 /s | hitscan, r = 3 m, and holding sweeps a 3 m-wide line | Rainbow beam with a sunny yellow core, star sparkles | WOOD |
| `rail1` | Zip Bolt | Railguns | 1 | 800 | 1 | 15 | 2 /s | line, pierces up to 2 objects, width 0.5 m | Glowing blue bolt with a zigzag trail and a crack-star at impact | GLASS |
| `rail2` | Double Bolt | Railguns | 2 | 9,500 | 2 | 60 | 2 /s | 2 parallel lines, pierce 3, width 0.8 m | Two bolts, bigger zigzags | GLASS |
| `rail3` | Mega Bolt | Railguns | 3 | 58,000 | 3 | 240 | 2 /s | line pierces everything, width 2 m, and a ring of sparkles bursts out along the line | Giant blue bolt plus a ring pulse | GLASS |
| `rocket1` | Foam Rocket | Rockets | 1 | 3,000 | 1 | 10 | 3 /s | splash r = 2.5 m | Chunky silver foam rocket with fat yellow fins and a puffy white trail. Lands in a silver-confetti puff. | METAL |
| `rocket2` | Big Rocket | Rockets | 2 | 13,000 | 2 | 40 | 2.5 /s | splash r = 4 m | Twice the size, silver/yellow stripes, double puff, small screen shake | METAL |
| `rocket3` | Rocket Swarm | Rockets | 3 | 80,000 | 3 | 160 × 5 rockets | 1.2 volleys/s | 5 rockets spread over r = 6, each splash r = 4 | A fan of 5 rockets corkscrewing in, rainbow puffs | METAL |

Implementation notes:

- **Family unlock order** follows the level order: lasers (starter, wood-heavy Train Town) → railguns (glass arrives in Dino Park) → rockets (metal-heavy Construction Zone).
- **Rockets** are projectiles. Each flies from just below the camera to the target in about 0.35 s on a slight arc. At most 12 are in flight at once.
- **Lasers** are instant. The beam is drawn for 80 ms per shot.
- **Railguns** are instant ray casts that collect every collider along the ray, up to the pierce count.
- Damage is applied through one function: `applyDamage(source, target)` in `logic/damage.ts`.

### 4.4 Catastrophes table (v1: 5, drag and drop)

All catastrophes are **original toy designs**: no faces copied from any franchise, no brand names, logos or character designs. Only **one catastrophe is active at a time** (this keeps performance in check). Each has its own charge ring. The first use after unlock is instant, and later uses need a full recharge. *(Changed during implementation, 2026-12-18:* every unlocked catastrophe also starts **each level** fully charged (`CATASTROPHE_START_CHARGED` in `tuning.ts`), so a level never opens with an empty tray.)

| ID | Name | Theme | Unlock at ★ | Power | Damage | Area / behavior | Duration | Recharge | Placement | Visual design (original) |
|---|---|---|---|---|---|---|---|---|---|---|
| `cat_ufo` | UFO Grabber (**first catastrophe**) | Space | 1,200 | 2 | 400 fall damage when dropped | The UFO **follows the cursor slowly**: the player steers it! Its tractor beam (r = 6) lifts objects up to size *large*, holds them 2 s at 25 m, then drops them. | 14 s | 45 s | Anywhere | Chunky teal saucer with a glass bubble top, rotating rim lights, a wobbly "woo-ooo" sound |
| `cat_dino` | Stomper | Dinosaurs | 2,200 | 2 | stomp 100 (r = 5), tail swipe 60 (r = 4, behind) | A wind-up toy dinosaur walks forward from the drop point, turns gently at the city edge and stomps every 0.8 s. | 20 s | 45 s | Anywhere on the ground. The drag direction sets its heading (default: toward the city center). | Lime-green chunky dino with orange back plates and a big spinning silver **wind-up key** on its back. Its roar puffs out music notes. |
| `cat_train` | Runaway Train | Trains | 6,000 | 2 | 60 per hit | A giant (2×) toy steam engine with 3 cars zooms along the nearest track, knocking everything within 2 m of the rails. Hit objects are launched sideways. | 12 s | 40 s | Must drop on or near a track. It snaps to the nearest track, and if none is within 6 m the ghost turns red with ✖. | Red-and-gold wooden engine, oversized cowcatcher, rainbow smoke puffs, no face |
| `cat_meteor` | Meteor Shower | Space | 19,000 | 3 | 120 per meteor (r = 3) | 20 cartoon meteors land randomly inside a 15 m circle | 6 s | 50 s | Anywhere. The ghost shows the circle. | Lumpy purple rocks with rainbow streak tails, a shooting-star sparkle, a flat crater decal for 5 s |
| `cat_robot` | Mixer Bot | Construction + robots | 30,000 | 4 | ram 200, stomp 300 (r = 6), punch 1,000 (single target) | **Truck mode:** drives along roads for 6 s, ramming vehicles. **Transform** (3 s cinematic: drum spins, panels flip, legs unfold). **Robot mode:** stomps toward the tallest breakable building and punches it. It is the only power-4 source, so it can topple the Mega Tower. | 22 s | 60 s | Must drop on a road (snaps to the nearest road) | An **orange and teal cement-mixer truck**. The striped mixing drum becomes the robot's chest, the cab splits into shoulders, and the wheels end up on its forearms. Its visor is a simple glowing bar (no face). |

How catastrophes fit the rule of three: they **bypass** materials, which is their reward value. They are kept from making weapons pointless by (a) recharge timers that are longer than the time the weapons take to clear a neighborhood, (b) one at a time, and (c) power gating on the toughest objects.

**Post-v1 catastrophe ideas:** Wrecking-Ball Crane (construction), Rocket Launch Shockwave (space), Volcano Burp (dino park, cartoon lava-colored bouncy balls), Bubble Flood.

---

## 5. City and destructibles

### 5.1 Size classes and hit points

HP grows ×4 per class, matching the ×4 per weapon tier, so each new tier "one-shots" the next size up.

| Size class | HP (= base points) | Examples | One-shot by |
|---|---|---|---|
| tiny | 5 | fence segment, mailbox, sawhorse, lamp post, traffic light, power pole | any tier-1 hit |
| small | 10 | car, tree, bench, bus shelter, girder stack | tier 1 |
| medium | 40 | house, shop, train car, digger, dump truck, greenhouse | tier 2 |
| large | 160 | barn, train station, apartment block, mobile crane, glass office tower, habitat dome | tier 3 |
| huge | 640 | clock tower, tower crane, steel bridge, launch rocket | about 4 tier-3 hits or catastrophes |
| mega | 2,560 | Robot City Mega Tower | Mixer Bot only (minPower 4) |

**Toughness within a size class:** an archetype can set `hpMult` (×1, ×1.5, ×2 or ×3; default ×1), so `maxHP = round(sizeHP × hpMult)`. It tops out at ×3, below the ×4 jump to the next class, so the size class still says roughly which weapon tier one-shots it. Points and meter credit already scale with maxHP, so tougher toys pay more. Toughness is always shown by look (chunkier walls, battlements) and by the number of damage stages (§5.3), never as a number.

### 5.2 Object archetypes (v1)

Every archetype is **built procedurally from parts** (boxes, wedges, cylinders and spheres). Those parts render as the intact object and become the debris when it breaks.

Most basic toys reuse a restricted archetype's builder (`basicFrom`) and are then repainted (`repaintBasic`): wood, metal and solid glass parts become checkered toy blocks in seeded primary colours, and window panes become plain light-yellow, so a basic toy never shows a glass cue. Landmarks (clock tower, Mega Tower, launch rocket and the rest) stay restricted: they are the "special" targets.

| Archetype | Material | Size | minPower | Levels | Moves? | Break style |
|---|---|---|---|---|---|---|
| Toy bench, toy mailbox | BASIC | tiny | 1 | 1–3 | no | follows the weapon (§4.1) |
| Toy-block car | BASIC | small | 1 | 1–3 | road | follows the weapon; limps when staged |
| Toy kiosk (×1.5 HP) | BASIC | small | 1 | 1–4 | no | follows the weapon |
| Toy cottage, toy shop | BASIC | medium | 1 | 1–5 | no | follows the weapon (2 stages) |
| Toy train car (behind a wooden engine) | BASIC | medium | 1 | 1–3, 5 | track | follows the weapon |
| Toy bus (×1.5) | BASIC | medium | 1 | 2–5 | road | follows the weapon |
| Toy dump truck (×1.5) | BASIC | medium | 1 | 3 | site | follows the weapon |
| **Toy fort** (×2, battlements) | BASIC | medium | 1 | 2–4 | no | 3 stages: battlements, tower roofs, front wall |
| Toy barn | BASIC | large | 1 | 1 | no | 3 stages |
| **Block tower** (×1.5, stacked toy blocks) | BASIC | large | 1 | 1–4 | no | each stage knocks a layer off the top |
| **Toy apartment** (×2, chunky 4-storey) | BASIC | large | 1 | 3–5 | no | roof bits, then the top floors |
| Toy bridge (Train Town's road bridge, ×1.5) | BASIC | large | 1 | 1 | no | 3 stages |
| Toy hover car | BASIC | small | 1 | 5 | road | follows the weapon |
| Fence segment, sawhorse, bench, mailbox | WOOD | tiny | 1 | 1–3 | no | splinter |
| Wooden power pole (+ wires) | WOOD | tiny | 1 | 1–2 | no | topple. Wires snap and droop to the ground, then fade. |
| Tree (trunk + chunky canopy blocks) | WOOD | small | 1 | all | no | splinter (canopy blocks bounce) |
| Wooden toy car | WOOD | small | 1 | 1–2 | road | pop apart (wheels roll away) |
| Wooden train engine / car | WOOD | medium | 1 | 1–2 | track | pop apart; tumbles if moving |
| Cottage house, shop, playground, site office | WOOD | medium | 1 | 1–3 | no | pop apart (roof first) |
| Barn, train station | WOOD | large | 1 | 1 | no | pop apart |
| Wooden bridge (road or rail) | WOOD | large | 1 | 1–2 | no | pop apart. Trains arriving at the gap stop and honk (§5.5). |
| Clock tower | WOOD | huge | **2** | 1 | no | topple, then shatter on landing |
| Traffic light, street lamp (glass top) | GLASS | tiny | 1 | all | no | shatter |
| Bus shelter, phone booth | GLASS | small | 1 | 1–4 | no | shatter |
| Moon buggy (glass bubble top) | GLASS | small | 1 | 4 | road | shatter |
| Greenhouse, glass shop, ticket booth | GLASS | medium | 1 | 1–5 | no | shatter |
| Fossil Museum dome, glass office tower, habitat dome | GLASS | large | 1 | 2–5 | no | shatter, top down |
| Observation tower, control tower, glass spire | GLASS | huge | **2** | 2, 4, 5 | no | topple, then shatter |
| Metal car, hover car | METAL | small | 1 | 3–5 | road | crumple-pop |
| Girder stack, satellite dish | METAL | small / medium | 1 | 3–4 | no | crumple-pop |
| Digger, dump truck, bulldozer, mixer truck, bus, maglev car | METAL | medium | 1 | 3–5 | road / track | crumple-pop (wheels and bucket fly off) |
| Steel water tower | METAL | large | 1 | 1, 3 | no | topple |
| Mobile crane, skyscraper frame, radar dish, fuel tank, power pylon | METAL | large | 1 | 3–5 | no | topple or crumple-pop |
| Tower crane, steel bridge, robot statue building | METAL | huge | **2** | 1, 3, 5 | no | topple |
| Launch rocket (on pad) | METAL | huge | **3** | 4 | no | topple, then confetti burst (never a realistic explosion) |
| Mega Tower | METAL + GLASS skin | mega | **4** | 5 | no | the slowest, grandest topple; the screen shakes and 3 confetti waves |
| **Fire station, police station** | protected | — | ∞ | all | no | **never**. A gold shield shimmer on hit, and debris bounces off. |
| **Rescue vehicles** | protected | — | ∞ | rebuild only | road | **never** |
| Ground, roads, rail track on ground, hills, water, volcano mountain | scenery | — | — | all | no | indestructible, not targetable (the cursor shows a plain crosshair) |

Infrastructure covered in v1: roads (indestructible), road and rail **bridges** (destructible), **train tracks** (indestructible on the ground, destructible as part of bridges), **level crossings** (barrier arms and a bell, destructible tiny wood/metal), **power lines** (poles or pylons with sagging wires that drop when a support breaks), street lamps, traffic lights and water towers.

### 5.3 Damage states and breaking

- **Hit (HP > 0):** squash-and-wobble (scale spring, 0.25 s), a puff at the impact point, and a material sound.
- **Stages of destruction** (every material, one system): an object falls apart in 0–3 visible stages before it breaks, so a kid can see "nearly there!" without a health bar. The stage count defaults by size and an archetype can override it (`stages`):

  | Size | Stages | Reached when HP drops below |
  |---|---|---|
  | tiny | 0 | (breaks on the first hit) |
  | small | 1 | 50% |
  | medium | 2 | 67%, 33% |
  | large / huge / mega | 3 | 75%, 50%, 25% |

  | Stage | Parts that pop off | Pose | Extra (cartoon only) |
  |---|---|---|---|
  | 1 "dented" | small trim: chimney, shutters, signs, a car's cabin | lean 2° | darken 5%, small puff |
  | 2 "wobbly" | the top section: roof, upper floor, cab | lean 4° | darken 10%, a white cartoon smoke puff every 2 s |
  | 3 "barely standing" | a side wall, a layer of blocks, a wheel that rolls away | lean 6°, small idle wobble | darken 15%, **dizzy stars** circling the top |

  Which parts go at which stage is decided once per object when it spawns (`logic/stages.ts` `assignStages`): hand-tuned `stage` tags on the key builders, otherwise an automatic split that keeps the biggest parts (≥ 40% of the volume) for the break and peels the rest top-first. One big hit can skip stages; every skipped stage plays at once. Each stage plays a clunk that rises in pitch and a small "+" pop, but stages give **no meter credit** (the §6.3 goal maths is unchanged). A staged vehicle limps: its speed is scaled by 1 / 0.8 / 0.65 / 0.5 per stage, and the cars behind keep their gap, so they slow down too (trains keep their speed). The state model keeps `cracked`, meaning stage ≥ 1.
- **0 HP: break.** The intact object is removed and its parts spawn as debris with an impulse away from the hit point, an upward kick and random spin. Break styles:
  - **pop apart:** parts fly as they are.
  - **splinter (wood):** like pop apart, plus 3–6 tiny "stick" pieces. Wood broken by the heat ray flies off toasted (one shade darker) with orange sparkles.
  - **shatter (glass):** each glass part splits into 2–4 shards with a sparkle. Shards live a short time (2 s) and then twinkle away.
  - **crumple-pop (metal):** a 0.15 s squash, then it pops into parts with 2–3 bonus "bolt" and "spring" bits.
  - **basic toys** take the style of the weapon that broke them: laser → toasted splinter, bolt → sparkle shatter, rocket → crumple-pop, catastrophe → plain pop.
  - **topple (tall things):** the whole object first becomes **one** dynamic rigid body (compound collider) and gets a torque away from the hit. When it lands hard on the ground it switches to *pop apart*. This is cheap and very satisfying.
- **Moving vehicles** pass their velocity on to their debris.

### 5.4 Protected good guys

The fire station, police station and all rescue vehicles are never targets. The cursor shows 🛡 over them. Shots hitting them make a gold shimmer and a friendly "ding", with no penalty. During gameplay, rescue vehicles stay parked inside their stations with their doors open, as a teaser for the ending.

### 5.5 Moving things

- **Cars** follow lanes on a **road graph** (nodes at intersections, edges as lanes). They pick a random next edge at each intersection, keep a gap from the car ahead, and wait at intersections using a simple one-car-at-a-time reservation per intersection. They stop at level crossings while the barrier is down. A spawner keeps the car count near the level's target, up to the level cap, by sending replacements in from the city edge after 5 s. When the rescue sirens start (`rescueStarted`), cars pull over to the curb and wait: each eases out to a curb distance worked out from its own width (`pullOverLat`, `logic/pullOver.ts`) and brakes to a stop, turning slightly toward the curb as it goes. A car already turning finishes the turn first. No new cars spawn until the next level loads. The crew starts its drive-in `YIELD_LEAD_S` (0.8 s) after the sirens, so the lane is clear. The crew is drawn at `RESCUE_SCALE` (1.5), and no ground rescue vehicle may be wider than `CREW_HALF_W` below car height (a unit test measures the models), so a parked car always clears it.
- **Trains** run on a **closed-loop track spline**. Level crossings lower their barriers and ring a bell when a train is within 15 m. If the track ahead is broken (a bridge destroyed), the train brakes, stops 4 m before the gap and toots its horn every 4 s. A train *on* a bridge when it breaks becomes dynamic and tumbles (counted as destroyed). Destroyed trains respawn from a tunnel portal after 15 s, at most 2 times per level.
- **Construction vehicles** (Level 3) shuttle along dirt-road loops: diggers swing their buckets, and dump trucks tip their beds at a dump spot.
- All moving vehicles are **kinematic** physics bodies: they push debris aside but are never pushed themselves.

---

## 6. Scoring and progression

### 6.1 Formulas

```
points(object)        = object.maxHP × levelMultiplier(L) × comboMultiplier
levelMultiplier(L)    = 2^(L−1)                     → 1, 2, 4, 8, 16
meterCredit(object)   = object.maxHP × levelMultiplier(L)   (no combo, so goals stay predictable)
weaponDamage(tier)    = familyBaseDamage × 4^(tier−1)       (rocket 10, laser 8, railgun 15)
objectHP(class)       = 10 × 4^k  for small..mega (k = 0..4); tiny = 5
object.maxHP          = round(objectHP(class) × hpMult)   (hpMult 1, 1.5, 2 or 3; §5.1)
levelGoal(L)          ≈ 800 × 2.9^(L−1), rounded to a friendly number
```

**Combo:** each break within 1.5 s of the previous break adds 1 to the chain. Combo multiplier by chain length: 1–4 → ×1, 5–9 → ×2, 10–19 → ×3, 20+ → ×5. It shows as a big bouncing bubble (`x2!`) with a rising "ding" pitch.

**Also scored:** each respawned train or car is worth its normal points.

### 6.2 Example numbers

| Event | Calculation | Points |
|---|---|---|
| L1: Ray Zapper breaks a cottage (medium) | 40 × 1 | 40 |
| L1: a tree (small) during a ×2 combo | 10 × 1 × 2 | 20 |
| L3: Foam Rocket breaks a dump truck (medium) | 40 × 4 | 160 |
| L3: Stomper topples a tower crane (huge) | 640 × 4 | 2,560 |
| L4: UFO drops a habitat dome (large) in a ×3 combo | 160 × 8 × 3 | 3,840 |
| L5: Mixer Bot topples the Mega Tower | 2,560 × 16 | 40,960 |

Destructive power grows exponentially in three ways at once: damage ×4 per tier, area grows per tier, and catastrophes add bursts of 100–1,000 damage per hit. Points grow exponentially too (×2 per level and ×4 per size class), so the numbers on screen keep getting bigger, which kids love.

### 6.3 Level goals (Boom Meter)

| Level | Goal (meter points) | Min. lifetime ★ after finishing (sum of goals) | Value available at start (target) |
|---|---|---|---|
| 1 Train Town | 800 | 800 | ≥ 1,350 |
| 2 Dino Park | 2,500 | 3,300 | ≥ 4,200 |
| 3 Construction Zone | 7,000 | 10,300 | ≥ 11,700 |
| 4 Space Port | 20,000 | 30,300 | ≥ 33,500 |
| 5 Robot City | 55,000 | 85,300 | ≥ 92,000 |

**Design invariant (unit-tested):** for every level L, `goal(L) ≤ 0.6 × availableValue(L)`. Here `availableValue(L)` is the total meterCredit of objects breakable using only the items unlocked at `Σ goal(1..L−1)` lifetime points. A child who only ever reaches the bare minimum can therefore always finish every level.

**Stars per level** (saved as the best result): ★ meter full; ★★ score ≥ 1.5 × goal; ★★★ score ≥ 2.2 × goal (reachable with bonus time and combos, easier on replays with more weapons).

### 6.4 Unlock table (automatic, by lifetime score)

Each unlock uses the same flow: mid-level unlocks get a **banner and a 1 s slow-mo**, and the new button pops into the tray, pulsing. A **full celebration card** always appears at the end of the level: the cards queue up right after the rescue, just before the results screen, and every un-celebrated unlock gets one.

| Lifetime ★ | Unlock | Type | Usually reached |
|---|---|---|---|
| 0 | Ray Zapper (lasers) | weapon | start |
| 300 | Ocean Blue train paint | cosmetic | early in L1 (a quick first reward!) |
| 800 | **Zip Bolt** (railguns) | weapon family | end of L1 (guaranteed) |
| 1,200 | **UFO Grabber** | catastrophe (the first one!) | early L2 |
| 2,200 | **Stomper** (dino) | catastrophe | late L2 (in Dino Park!) |
| 3,000 | **Foam Rocket** (rockets) | weapon family | end of L2 (guaranteed) |
| 4,500 | Wide Zapper | tier 2 | L3 |
| 6,000 | **Runaway Train** | catastrophe | L3 |
| 7,000 | Crane Hook cursor | cosmetic | L3 |
| 8,000 | Dino Rockets skin | cosmetic | L3 |
| 9,500 | Double Bolt | tier 2 | end of L3 (guaranteed) |
| 13,000 | Big Rocket | tier 2 | L4 |
| 16,000 | Rainbow train paint | cosmetic | L4 |
| 19,000 | **Meteor Shower** | catastrophe | L4 (in Space Port!) |
| 24,000 | UFO cursor | cosmetic | L4 |
| 30,000 | **Mixer Bot** | catastrophe | end of L4 (guaranteed, ready for the finale) |
| 38,000 | Dino Claw cursor | cosmetic | L5 |
| 45,000 | Rainbow Beam | tier 3 | L5 |
| 58,000 | Mega Bolt | tier 3 | L5 |
| 70,000 | Star Zapper skin | cosmetic | L5 / replay |
| 80,000 | Rocket Swarm | tier 3 | end of L5 (guaranteed) |
| 100,000 | Gold train paint | cosmetic | replays |

Thresholds grow roughly ×1.3–1.6 per step. Everything **needed** for a level's goal is guaranteed by the end of the previous level. Everything else is a bonus that arrives sooner with good play.

### 6.5 Rescue vehicle collectibles (by level completion)

The starting crew is the **Fire Engine** and the **Police Car**. Each first-time level completion adds one vehicle to the rebuild parade, and each has a job in the animation:

| Completes | New rescue vehicle | Job in the rebuild |
|---|---|---|
| L1 | Tow Truck | Tows away car and train rubble |
| L2 | Rescue Helicopter | Hovers and drops water on smoke puffs |
| L3 | Crane Truck | Lifts blocks back into place on tall buildings |
| L4 | Space Rescue Rover | Sweeps rubble with spinning brushes |
| L5 | Helper Bot (a ladder truck that unfolds into a friendly helper robot) | Stacks blocks and waves at the camera |

The **Garage** (main menu) shows collected vehicles on a slowly turning platform. Locked ones show as dark silhouettes.

### 6.6 Cosmetics (v1: 9)

Equipped from the **Toy Box** menu (icons only):

- **Train paint** (applies to all toy trains and to the Runaway Train): Classic Red (default), Ocean Blue, Rainbow, Gold.
- **Cursor:** Crosshair (default), Crane Hook, UFO, Dino Claw.
- **Weapon skins:** Dino Rockets (rockets become little green dinos with spikes and a roar-whoosh), Star Zapper (star-shaped laser bolts).

---

## 7. Levels

**Version 1 has 5 levels**, in this order:

| # | Theme | Why this order | City size | Destructible objects (approx.) | Material mix (B/W/G/M) | Gated teasers | Moving things | Level catastrophe moment |
|---|---|---|---|---|---|---|---|---|
| 1 | **Train Town** | His favorites (trains and cars), "everything smashes!" with the starter heat ray, and the onboarding | 3×3 blocks, ~60 m | ~55 | 70 / 20 / 5 / 5 | glass phone booth, steel water tower, clock tower (🔒 power 2) | 1 train loop (wooden engine, toy cars) with a crossing and a wooden bridge over a creek; 5 toy cars and 1 wooden car | none (the UFO Grabber unlocks right after) |
| 2 | **Dino Park** | Introduces glass and the Zip Bolt; dinos for the Stomper | 4×4, ~80 m | ~80 | 55 / 15 / 25 / 5 | observation tower (🔒 power 2) | 1 train, 7 cars and a toy bus, a park tram | UFO Grabber (early) and Stomper (late) unlock here |
| 3 | **Construction Zone** | Introduces metal and the rockets | 4×4 plus a building site, ~90 m | ~110 | 40 / 10 / 10 / 40 | tower cranes and steel bridge (🔒 power 2) | diggers, dump trucks (2 toy), bulldozers and mixer trucks on site loops; metal and toy cars, buses | Runaway Train unlocks here; send it through the building site |
| 4 | **Space Port** | Big shiny targets; the Meteor Shower unlocks here | 5×5, ~110 m | ~150 | 25 / 5 / 40 / 30 | launch rocket (🔒 power 3), control tower (🔒 power 2) | elevated maglev, moon buggies, fuel trucks | **The rocket launches** at the end, in the celebration (rebuilt if it was destroyed) |
| 5 | **Robot City** (finale) | Everything at once, the biggest numbers, the giant robot | 6×6, ~130 m | ~200 | 15 / 10 / 30 / 45 | **Mega Tower (🔒 power 4)** | hover cars, maglev, a train | Mixer Bot versus the Mega Tower |

**Theme details**

1. **Train Town:** toy-block houses, shops, block towers and forts, a few wooden houses, a red train station, a toy barn, fields and trees, a creek with a wooden rail bridge, a level crossing with a barrier and bell, a wooden power-pole line, a clock tower in the square, a fire station and a police station.
2. **Dino Park:** a city around a dinosaur-themed park: the glass **Fossil Museum dome**, a glass gift shop and greenhouses, wooden playgrounds and a fence maze, giant ferns (trees), a volcano mountain (scenery) with a fountain, footprint-shaped ponds, a park tram, and an observation tower. **No dinosaur figures are targets** (only the Stomper toy, and it is the player's).
3. **Construction Zone:** a half-built skyscraper frame, 2 tower cranes, a mobile crane, a fleet of diggers, dump trucks, bulldozers and mixer trucks, girder stacks, wooden site offices and sawhorses, a nearly finished glass office tower, a steel road bridge and metal power pylons.
4. **Space Port:** a launch pad with a giant striped toy rocket, glass habitat domes, a glass control tower, radar and satellite dishes, fuel tanks (they burst into confetti), an elevated maglev loop and moon buggies.
5. **Robot City:** futuristic glass and metal towers, robot-shaped statue buildings, hover cars on raised roads, a maglev, a classic train loop and the **Mega Tower** in the center. Completing it plays a **finale celebration**: all the rescue vehicles parade, the camera does a fireworks flyover, and the screen says "★ YOU DID IT, PLAYER 1! ★".

**Material mix** is the share of **meter value** (maxHP), not of object count, because big things count, and it is `[basic, wood, glass, metal]` in `materialMix`. The restricted share (wood + glass + metal) goes up every level: about 30% → 45% → 60% → 75% → 85%. A unit test generates every city and checks each share is within ±10 points of its target and that the restricted share rises strictly from level to level. `?mix` logs the computed shares. Later levels add more restricted objects but never *require* them: basic toys alone may fill the meter (no fail states).

**Win condition to advance:** fill the Boom Meter (goal in §6.3). Completing level N unlocks level N+1 on the **Level Map** (5 toy islands linked by a dotted train track, where a little train icon moves to the selected island). Every completed level stays replayable.

**Level data** lives in `src/data/levels.ts`: `{ id, name, seed, gridSize, blockSize, themeId, palette, archetypeWeights, landmarks[], roads, tracks, vehicleCounts, goal, starThresholds, musicTrackId, rescueReward, materialMix }`. Cities are **generated from a seed** at load time, so the same level always looks the same.

**Post-v1 levels:** Airport, Snowy Toy Town, Volcano Island, Moon Base, Harbor with toy boats, and a Sandbox / Free Play mode with all items and endless respawns.

---

## 8. Visual and audio style

### 8.1 The toy aesthetic

- **Shapes:** chunky low-poly primitives (boxes, wedges, cylinders with 8–12 sides, spheres). Proportions are squat and fat like toddler toys: wheels too big, roofs too tall. Edges are slightly beveled where cheap (beveled-box geometry for common sizes). There are **no studs or interlocking-brick details**; the look is wooden blocks, die-cast and chunky plastic.
- **Shading:** `MeshToonMaterial` with a 3-step gradient map (generated in code), one warm directional "sun" with soft shadows, a sky-blue hemisphere fill and light distance fog. Materials get a pattern from a tiny procedural `CanvasTexture`: wood grain, glass shine streaks, metal bolt dots.
- **Sky:** a CSS gradient behind a transparent canvas, plus chunky low-poly clouds drifting slowly.
- **Ground:** a flat green "play mat" with a slightly darker grid line, gray roads with dashed yellow lines, and brown dirt for the construction site.
- **Accessibility:** materials always differ by **pattern** as well as color. Siren and flashing lights blink at **3 Hz or less** (photosensitivity guideline). Screen shake is gentle and can be turned off in Settings.

### 8.2 Palette (starting values in `render/palette.ts`)

| Role | Hex |
|---|---|
| Sky top / bottom | `#7CC8FF` / `#E3F6FF` |
| Grass mat / grid line | `#7ED957` / `#6BC24A` |
| Road / road dash | `#5B6178` / `#FFD23F` |
| Dirt (construction) | `#C99A6B` |
| **WOOD** family | `#F4A259`, `#E07A2F`, `#FFC380`; grain `#C8632A` |
| **GLASS** family | `#5BC8F5`, `#8EDCFF`, `#2E9BE0` (opacity 0.65) |
| **METAL** family | `#B8C2CC`, `#8E9AA8`, `#DDE3EA`; bolts `#FFD23F` |
| Accent paints (roofs, doors, stripes, up to 30% of an object) | `#E63946`, `#FFD23F`, `#4ADE80`, `#A78BFA`, `#FF5DA2` |
| Fire red / police blue / shield gold | `#E63946` / `#1D4ED8` / `#FFD700` |
| Puff smoke | `#FFFFFF`, `#F1F1F1` |
| Confetti | `#FF5DA2`, `#FFD23F`, `#4ADE80`, `#60A5FA`, `#A78BFA`, `#FF8C1A` |
| UI ink / UI panel | `#1E2A4A` / `#FFFFFF` with 6 px colored borders |

**Rule:** at least 70% of an object's visible surface uses its **material's** color family. Accent paints can decorate the rest.

### 8.3 Cartoon effects (all pooled and instanced)

- **Puff:** 4–8 white spheres that scale up and fade (0.5 s).
- **Confetti:** instanced quads with gravity, spin and random palette colors (1.2 s).
- **Sparkles:** additive star sprites for glass and unlocks.
- **Point pops:** floating `+40` numbers (pooled DOM elements, at most 20 alive).
- **Wobble:** squash-and-stretch spring on hit.
- **Beam and bolt trails:** stretched quads.
- **Water spray** (rescue): arcs of blue droplet spheres.
- **Craters:** flat dark discs that fade after 5 s.
- **Siren lights:** emissive red/blue toggling plus a glow sprite (no real point lights).
- **Toasty glow** (heat ray on wood): the hit spot's instance color lerps toward bright orange, then settles one shade darker, with orange sparkles and a tiny white puff.
- There is **no realistic fire, smoke plumes, blood or scorch marks.** Flames never appear: the heat ray's "burn" is only the toasty glow above. Fuel tanks burst into confetti.

### 8.4 Sound effects (Web Audio, all synthesized)

| Sound | Recipe sketch |
|---|---|
| Rocket whoosh | Band-pass filtered noise sweeping high to low, 0.35 s |
| Laser pew | Saw wave 1,200→300 Hz in 0.12 s |
| Toasty sizzle (laser on wood) | Short high-passed noise hiss, 0.15 s |
| Wood toast-pop (wood break) | Sizzle, then a hollow "clack" pop (triangle at 400 Hz plus a short noise burst) |
| Bolt zip | Square wave with fast vibrato and a sharp click at impact |
| Glass shatter | 6–10 random high sine "tinks" (2–5 kHz) spread over 0.3 s |
| Rocket boom (metal break) | Noise burst plus a sine dropping 180→60 Hz, with a low FM clang |
| Metal crumple | Low FM clang plus a "sproing" spring |
| **Boing** (wrong material) | Sine 200→500→250 Hz with vibrato, 0.35 s |
| Locked clunk | Low thud plus a 2-note descending chime |
| Protected ding | A friendly high bell |
| Combo ding | A bell whose pitch rises with the chain length |
| Train horn | Two detuned saws in a fifth, low-passed, with a slow attack |
| Train chug | Filtered noise pulses synced to the train's speed |
| Crossing bell | Square "ding-ding" at 2 Hz |
| Car beep | Short square beeps |
| Fire siren / police siren | Sine wail sweep / two-tone "nee-naw" square |
| Dino roar (friendly) | Low saw with formant filter sweep, vibrato and soft distortion, ending in a cute up-chirp |
| Stomp | Sub sine thump plus a noise thud |
| Meteor whistle | Descending sine glide, then a boom |
| UFO | Sine with a slow LFO ("woo-ooo"); tractor beam hum |
| Robot transform | Ratchet clicks (noise ticks) plus a rising sweep and a "ka-chunk" |
| Rebuild bloop | Short sine "bloop", each block a step up the pentatonic scale |
| Unlock fanfare / level complete / meter full | Major arpeggio jingles (square plus triangle) |
| UI click / hover | Soft tick / tiny blip |

Mix rules: limit simultaneous instances per sound (e.g. at most 6 pops); slightly randomize pitch (±5%) to avoid repetition; route all sounds through `sfx` → `master` gain nodes; duck the music 30% for 0.5 s on big events.

### 8.5 Music

- A small **step sequencer** in code using a lookahead scheduler (`AudioContext.currentTime`), with 4 voices (bass, chords, lead, drums made from noise and sine kicks).
- Each theme has a 16-bar loop in a major key at 110–130 BPM: Train Town (shuffle "chugga" beat), Dino Park (bongo toms), Construction Zone (clanky percussion), Space Port (arpeggio synth), Robot City (square-wave robot funk), plus a menu tune. Patterns are stored as compact data in `audio/songs.ts`.
- Default music volume is 40%. The AudioContext starts on the first click (browser autoplay rules), which is the big ▶ Play button.

### 8.6 Voice cues

Short phrases use the browser's built-in `speechSynthesis` (no assets, no network). Each is **always paired with a jingle**, so nothing breaks if no voice is installed. The core list (all ≤ 3 words): "Boom time!", "Click here!", "Wow!", "Try blue!", "Try orange!", "Try silver!", "Later!", "New zapper!", "New bolt!", "New rocket!", "Drag it!", "Super!", "Here they come!", "Good as new!", "You did it!".

**Hover explain lines** (§9.1, each plays at most once per session; data in `src/data/uiExplain.ts`): "Spin!", "Zoom in!", "Zoom out!", "Go home!", "Pause!", "All done!", "Skip!", "Play!", "Pick a city!", "Your toys!", "Rescue team!", "Keep going!", "Again!", "Next city!", "Go back!", "Fill it up!", "New toy soon!", "Keep smashing!" (locked weapons and catastrophes), "Finish first!" (locked islands), plus each weapon's and catastrophe's name ("Ray Zapper!", "UFO Grabber!"). When no voice is available, the picture bubble alone explains the button. There is a voice on/off toggle in Settings, and the voice uses a slightly raised pitch (1.2) and a slower rate (0.9).

**On the target laptop (Pop!_OS):** Firefox speaks through `speech-dispatcher`, which may have no voices installed, or only the robotic `espeak-ng` voice. The voice setting defaults to **on only if `speechSynthesis.getVoices()` returns at least one voice**; otherwise the game stays jingle-only. Optional parent setup for a voice: `sudo apt install speech-dispatcher espeak-ng`. A robot-sounding voice fits this game fine.

---

## 9. UI and HUD

All UI is an **HTML/CSS overlay** above the canvas (crisp, easy to lay out and easy to test). Icons are **inline SVGs generated in code** (`ui/icons.ts`). The font is a system font stack (`"Nunito", "Comfortaa", ui-rounded, "Fira Sans", "Ubuntu", system-ui, sans-serif`, weight 800), with no web-font download. Rounded fonts are usually not installed on Pop!_OS, so the UI must look good in the plain fallback. Text is mostly digits anyway. The minimum button size is **88×88 px** (weapon buttons 112 px). Every button has a hover bounce plus a click sound.

**"What does this do?"** Every HUD and menu button explains itself on hover, with no reading: after hovering for 0.4 s (`HOVER_EXPLAIN_DELAY_S`) a small round **picture bubble** pops out of it with a looping animation of what it does (⟲ ⟳ a tiny city spins, ➕ ➖ it grows or shrinks, 🏠 the view swoops back, ⏸ the city freezes, 🏁 the flag waves), and a short **voice line** plays once per session (`HOVER_VOICE_ONCE`, §8.6). Weapon buttons show the material block they beat popping apart and say the weapon's name; catastrophe buttons start the ghost hand dragging them onto the city and say the catastrophe's name. Locked weapons, the locked catastrophe and locked islands say "Keep smashing!" or "Finish first!". The button → picture/voice mapping is pure data in `src/data/uiExplain.ts`.

### 9.1 HUD layout

```
┌───────────────────────────────────────────────────────────────┐
│ ★ 12,340              [=====BOOM METER======🏁]          ⏸   │
│ (🎁) x3!                    ⇧ (level start)                   │
│                                                               │
│                         (3D city)                             │
│                                                               │
│                                                       ⟲ ⟳     │
│ [🛸][🦖][🚂]        (🔫) (⚡) (🚀)                      ➕ ➖ 🏠  │
│  catastrophes    weapons (ringed in material colors)  camera  │
└───────────────────────────────────────────────────────────────┘
```

- **Score:** a star icon plus a big rolling number, top left. This is the *level* score.
- **Next Toy badge** (how to level up, under the score): the **next unlock** (weapon, catastrophe or cosmetic) as a dark silhouette inside a **gift-pink ring** with a little 🎁, never ★, so it never looks like the Boom Meter. The ring fills as the *lifetime* score approaches that unlock's threshold (counted from the previous unlock, `nextUnlock()` in `logic/progression.ts`). When it fills, the silhouette pops into colour, the unlock banner plays, and the badge moves on to the next unlock. No target number is shown; the ring is enough. The combo bubble bounces to its right.
- **Boom Meter** (finish this level): a thick, rounded bar that fills with a moving rainbow stripe and ends in a checkered flag. At the start of **every** level, once the intro swoop ends, the flag waves and an arrow bounces up at it for a few seconds ("fill this to finish"). For the first 5 breaks of each level (`METER_TRAIL_BREAKS`) a sparkle flies from the break into the meter, and the bar does a little gulp. On reaching the goal, the flag waves, the bar turns gold and a **golden shrinking ring** (bonus time) appears around the flag.
- **Weapon buttons:** 3 big round buttons in unlock order: 🔫 heat ray (orange ring, wood block swatch), ⚡ bolt (blue ring, glass pane swatch), 🚀 rocket (silver ring, bolted metal plate swatch), each with a small checker swatch for basic toys. The selected button is raised and glowing. Locked families show a gray silhouette with a padlock, to build anticipation; the padlock sits in a **progress ring** that fills toward that weapon's unlock. **Power stars** (1–3 small stars) sit on top of the button and hop when a new tier lands.
- **Catastrophe tray:** square buttons with a circular **charge ring**. When ready they wiggle every 5 s and glow. Of the locked ones, only the **next** one shows, as a dark silhouette with a padlock and a progress ring; the rest stay a surprise.
- **Cursor:** a custom crosshair in the weapon's color that changes state over objects (✅ / 🔄 + correct weapon icon / 🔒 / 🛡), as in §2.
- **Hover highlight:** the targeted object's instance color brightens 15% with a slow shimmer.

### 9.2 Hints and onboarding (no text walls)

- **Level 1 script** (runs once and is saved in `tutorial` flags):
  1. Intro swoop. A **pulsing arrow and a bouncing hand** point at the nearest big wooden house. Voice: "Click here!" Nothing else is on screen except the score.
  2. On the first break: a "Wow!" voice, an extra-big confetti burst, and the arrow disappears.
  3. After 3 breaks, the Boom Meter pulses and a sparkle flies from the next break into the meter (showing what it is for).
  4. The first time the cursor hovers a 🔒 or mismatched object: a padlock or boing animation, and the voice says "Later!" (as implemented: "Later!" for the padlock; for a mismatch the voice names the right weapon instead, e.g. "Try blue!", and that button pulses)
- **New weapon family** (first level after unlocking): the new button pulses, and an arrow arcs from the button to a matching-color target.
- **First catastrophe (the UFO Grabber):** a ghost hand demonstrates dragging from the button to the city (loops until the player tries). Voice: "Drag it!" Once the UFO is down, the ghost hand wiggles the mouse to show that the UFO follows it.
- **Idle helper (every level):** 10 s with no successful hit → the arrow points at the nearest breakable target and the matching weapon button pulses. 25 s with a ready catastrophe → that button wiggles harder.

### 9.3 Screens

| Screen | Contents (icons first) |
|---|---|
| **Title / Main menu** | Animated toy city in the background (a slow orbit, a train going round). A giant ▶ **Play** button (goes to the Level Map with the next level highlighted). Smaller buttons: 🗺 Level Map, 🧸 Toy Box, 🚒 Garage, ⚙ Settings. The title logo is made of 3D toy letters, with a **"PLAYER 1"** badge under it. |
| **Level Map** | 5 island tiles with each theme's icon (🚂 🦕 🏗 🚀 🤖), best stars and a 🔒 on locked levels. A locked island has a dotted arrow from the island before it and a waving checkered flag: "finish that one first". Click an island to play. |
| **Pause** | ▶ resume, 🔁 restart level, 🗺 map, ⚙ settings |
| **Unlock celebration** | A full-screen card: drumroll, the item spinning on a pedestal in its color, sparkles, fanfare and a voice line. One big 👍 button. Several unlocks queue up one after another. |
| **Results** | Score count-up, 3 stars filling with "ding"s, a 👑 for a new best, the **Next Toy ring** filling with the points just earned (when it crosses a threshold it bursts, then starts on the next unlock; `unlockSteps()`), reward cards that flip over one by one (tap to flip faster), and big ▶ next, 🔁 replay and 🏠 home buttons. Each rescue vehicle card has its own icon (tow truck, helicopter, crane truck, space rover, helper bot). A tier-up card shows the weapon growing with its new power stars. |
| **Toy Box** | 3 rows (🚂 train paint, 🎯 cursor, ✨ weapon skins). Tap a tile to equip it (the equipped one gets a big check). Locked tiles are silhouettes with a padlock. |
| **Garage** | Rescue vehicles on a turntable. Tap one to hear its horn or siren and see its lights flash. |
| **Settings** | Speaker icon sliders: 🔊 master, 🎵 music, 💥 effects; 🗣 voice on/off; 📳 screen shake on/off; quality: 🐢 low / 🐇 medium / 🚀 high / 🅰 auto. A **"Grown-ups"** button (small, lower corner) opens the parent gate. |
| **Parent gate** | Shows "Grown-ups only" and a multiplication question (e.g. "7 × 8 = ?") with a number pad, then **hold** the red button for 3 s. Inside: 🗑 Reset save (with one more hold-to-confirm), plus build version info. |

---

## 10. Save system

- **Storage:** `localStorage`, key `toycitykaboom.save`. Before every write, the previous good copy is kept in `toycitykaboom.save.backup`.
- **When to save:** on every unlock, level completion and settings change; **every 10 s during play** (lifetime score so far); and on `visibilitychange` (hidden) and `pagehide`. Writes are debounced to at most once per second. *Progress is never lost:* points earned in an unfinished level still count toward the lifetime total.
- **Robustness:** if parsing fails or validation fails, fall back to the backup, then to a fresh save. The broken string is kept as `toycitykaboom.save.corrupt` for debugging. If `localStorage` is unavailable (private mode or blocked), use an in-memory store and the game still works.
- **Debug URL flags** (`?unlockAll`, `?score=`) use an in-memory store and **never** write to the real save.
- **Unlocks are derived:** on load, recompute unlocked items from `lifetimeScore` and `levels` (thresholds are data), then union them with the stored list. Changing thresholds later never removes something a child already has.

### Data format (version 1)

```ts
type LevelId = 'train-town' | 'dino-park' | 'construction-zone' | 'space-port' | 'robot-city';

interface SaveDataV1 {
  version: 1;
  createdAt: string;            // ISO date
  updatedAt: string;            // ISO date
  lifetimeScore: number;        // all points ever earned (the unlock currency, never spent)
  currentLevel: LevelId;        // the level highlighted on Play
  levels: Record<LevelId, {
    unlocked: boolean;
    completed: boolean;
    bestScore: number;
    stars: 0 | 1 | 2 | 3;
    plays: number;
  }>;
  unlocked: string[];           // item ids: weapons, catastrophes, cosmetics
  celebrated: string[];         // item ids whose full unlock card has been shown
  rescueFleet: string[];        // e.g. ['fire-engine', 'police-car', 'tow-truck']
  equipped: {
    trainPaint: 'red' | 'blue' | 'rainbow' | 'gold';
    cursor: 'crosshair' | 'crane-hook' | 'ufo' | 'dino-claw';
    rocketSkin: 'default' | 'dino';
    laserSkin: 'default' | 'star';
  };
  settings: {
    master: number;             // 0..1
    music: number;              // 0..1
    sfx: number;                // 0..1
    voice: boolean;
    screenShake: boolean;
    quality: 'auto' | 'low' | 'medium' | 'high';
  };
  tutorial: {
    firstBreak: boolean;
    meterExplained: boolean;
    firstLock: boolean;
    firstMismatch: boolean;
    firstDrag: boolean;
    seenFamilies: Array<'rocket' | 'laser' | 'rail'>;
  };
}
```

`save/migrations.ts` holds `migrate(raw: unknown): SaveDataV1`, a chain of `vN → vN+1` functions. Every future field needs a default and a migration test.

---

## 11. Technical architecture

### 11.1 Engine comparison

| Option | Breakable-object physics | Perf with many debris | Docs and examples | AI-assistant friendliness | Notes |
|---|---|---|---|---|---|
| **Three.js + Rapier** (`@dimforge/rapier3d-compat`) | Rapier: fast WASM, sleeping, CCD, collision groups, contact-force events, shape queries | Excellent (native-speed solver; instancing in Three is simple) | Three: huge docs and hundreds of examples. Rapier: good JS guide and API docs. | **Best.** Three.js is the most common 3D web library in training data, with a small, stable API and plain TypeScript. | You assemble the pieces yourself (UI, particles, audio), which suits this spec because it is all custom anyway. |
| Three.js + cannon-es | Pure JS, easy to read, but fewer features (weak sleeping/CCD) | Struggles beyond a few hundred bodies | OK, but maintenance has been sporadic | Good | Simpler setup, but debris performance is exactly our bottleneck. |
| Babylon.js + Havok (built-in physics v2) | Havok: excellent, industrial-grade | Excellent | Very good docs and Playground | Good (TS-native), with fewer third-party examples than Three | Batteries included (GUI, particles, audio) but a bigger bundle and a more opinionated framework. **Strong runner-up.** |
| PlayCanvas | ammo.js (older and heavier) or custom integrations | Good rendering | Good, but centered on its cloud editor | Weaker for a code-only workflow | The editor-centric workflow doesn't fit "AI writes all code". |

**Decision: Three.js (WebGLRenderer) + Rapier 3D (compat build), in TypeScript and bundled with Vite.**

Reasons:

1. Rapier's sleeping, collision groups and shape queries are exactly what pooled debris and catastrophe hit tests need.
2. Three's `InstancedMesh` makes thousands of blocks cost a handful of draw calls.
3. Both libraries are very well documented and very familiar to AI coding assistants.
4. The compat build inlines its WASM, so it needs no special Vite config and works on GitHub Pages.

The WebGL renderer is used, not WebGPU, for maximum compatibility with older laptops. On the target (Pop!_OS with Intel graphics), WebGL 2 runs on the Mesa driver, which is solid in both Firefox and Chrome. WebGPU on Linux is still unreliable.

### 11.2 Dependencies

- Runtime: `three`, `@dimforge/rapier3d-compat`. **Nothing else.**
- Dev: `typescript`, `vite`, `vitest`, `@types/three`. Optional: `eslint` + `typescript-eslint`, `prettier`.
- No network calls at runtime: no fonts, analytics, CDNs or external links.

### 11.3 Folder structure

```
/
├─ index.html                 # canvas + #ui root, CSS sky gradient
├─ package.json / package-lock.json
├─ tsconfig.json              # strict: true, noUncheckedIndexedAccess
├─ vite.config.ts             # base: './', vitest config inline
├─ SPEC.md                    # this file
├─ CLAUDE.md                  # created in M0: conventions + "read SPEC.md first"
├─ .github/workflows/deploy.yml
├─ public/favicon.svg
└─ src/
   ├─ main.ts                 # boot: init Rapier, load save, start Game
   ├─ game/
   │  ├─ Game.ts              # owns loop, state machine, systems
   │  ├─ states.ts            # Boot | Menu | LevelMap | Playing | Paused | Bonus | Rescue | Results
   │  └─ LevelRuntime.ts      # per-level state (see 11.5)
   ├─ core/
   │  ├─ loop.ts              # rAF + fixed-step accumulator
   │  ├─ events.ts            # typed event bus
   │  ├─ rng.ts               # seeded PRNG (mulberry32)
   │  ├─ pool.ts              # generic object pool
   │  └─ math.ts              # reusable temp vectors, easing, springs
   ├─ data/                   # PURE DATA, no three/rapier imports
   │  ├─ tuning.ts            # every magic number (Appendix A)
   │  ├─ materials.ts
   │  ├─ weapons.ts
   │  ├─ catastrophes.ts
   │  ├─ archetypes.ts        # size class, material, minPower, breakStyle, builder id
   │  ├─ levels.ts
   │  ├─ unlocks.ts           # unified unlock table (§6.4)
   │  ├─ cosmetics.ts
   │  └─ rescue.ts
   ├─ logic/                  # PURE FUNCTIONS, unit-tested, no three/rapier
   │  ├─ damage.ts            # effectiveness matrix, power gating, applyDamage
   │  ├─ scoring.ts           # points, combo, meter, stars
   │  ├─ progression.ts       # unlocks from score, guarantee check
   │  └─ hints.ts             # hint decision logic
   ├─ save/
   │  ├─ schema.ts            # SaveDataV1 + defaults + validate()
   │  ├─ migrations.ts
   │  └─ SaveStore.ts         # StorageAdapter (localStorage | memory), debounce, backup
   ├─ city/
   │  ├─ CityGenerator.ts     # seed + level data → CityLayout (pure-ish, testable)
   │  ├─ roadGraph.ts
   │  ├─ trackGraph.ts
   │  ├─ builders/            # archetype → Part[] (house.ts, tower.ts, crane.ts, car.ts, train.ts, …)
   │  └─ CityObject.ts
   ├─ render/
   │  ├─ Renderer.ts          # WebGLRenderer, lights, shadows, resize, pixel ratio
   │  ├─ palette.ts
   │  ├─ materials.ts         # toon materials + procedural pattern textures
   │  ├─ InstancedBatch.ts    # one InstancedMesh per (shape, materialKind), slot alloc/free
   │  ├─ CameraRig.ts         # auto-frame, zoom-to-cursor, rotate steps, follow
   │  └─ effects/             # Puffs, Confetti, Sparkles, Beams, PointPops, Craters, Water
   ├─ physics/
   │  ├─ PhysicsWorld.ts      # Rapier world, fixed step, collision groups, event queue
   │  ├─ DebrisSystem.ts      # pooled debris bodies, budget, settle → rubble → despawn
   │  └─ queries.ts           # raycast, line pierce, sphere overlap → CityObject ids
   ├─ systems/
   │  ├─ WeaponSystem.ts
   │  ├─ CatastropheSystem.ts
   │  ├─ catastrophes/        # UfoGrabber.ts, Stomper.ts, RunawayTrain.ts, MeteorShower.ts, MixerBot.ts
   │  ├─ DamageSystem.ts      # glue: logic/damage → CityObject state → break → debris
   │  ├─ TrafficSystem.ts
   │  ├─ TrainSystem.ts
   │  ├─ RescueSequence.ts
   │  ├─ HintSystem.ts
   │  └─ PerfGovernor.ts
   ├─ audio/
   │  ├─ AudioEngine.ts       # context, buses, unlock-on-gesture
   │  ├─ sfx.ts               # recipe functions
   │  ├─ music.ts / songs.ts  # sequencer + pattern data
   │  └─ voice.ts             # speechSynthesis wrapper with jingle fallback
   ├─ ui/
   │  ├─ styles.css
   │  ├─ icons.ts             # inline SVG builders
   │  ├─ Hud.ts, Cursor.ts, WeaponBar.ts, CatastropheTray.ts, BoomMeter.ts
   │  ├─ screens/             # MainMenu, LevelMap, Pause, Results, UnlockCard, ToyBox, Garage, Settings, ParentGate
   │  └─ Onboarding.ts
   └─ debug/
      └─ DebugPanel.ts        # ?debug: fps, body counts, draw calls, add score, unlock all, jump to level
```

Tests live next to the code as `*.test.ts` (e.g. `src/logic/scoring.test.ts`).

### 11.4 Main systems and update order (per frame)

1. Input (mouse state into an intent)
2. CameraRig
3. WeaponSystem / CatastropheSystem (spawn shots, run catastrophe state machines, issue damage queries)
4. TrafficSystem / TrainSystem (move kinematic bodies)
5. **PhysicsWorld.step**: fixed 1/60 s, at most 2 substeps per frame. If the frame falls further behind, the game runs in slow motion rather than spiralling.
6. Drain the contact-force events into DamageSystem (debris crush)
7. DamageSystem (apply queued damage, handle breaks, spawn debris, emit events)
8. DebrisSystem (sync transforms into instance matrices, handle settling and cleanup)
9. Effects
10. HintSystem
11. Hud (reads LevelRuntime, throttled to 30 Hz for DOM writes)
12. Renderer.render
13. PerfGovernor sample

Systems talk through the **typed event bus** (`objectHit`, `objectStage`, `objectBroken`, `mismatch`, `locked`, `comboChanged`, `meterFull`, `unlock`, `catastropheStarted`, `catastropheEnded`, …). Audio, UI and the save store only *listen*, which keeps gameplay code free of UI and audio calls.

### 11.5 Game state model

```ts
// Top level (Game.ts)
type GameState =
  | { kind: 'boot' }
  | { kind: 'menu' }
  | { kind: 'levelMap' }
  | { kind: 'playing'; level: LevelRuntime }
  | { kind: 'paused'; level: LevelRuntime }
  | { kind: 'bonus'; level: LevelRuntime; remaining: number }
  | { kind: 'rescue'; level: LevelRuntime }
  | { kind: 'results'; summary: LevelSummary };

// Per level
interface LevelRuntime {
  levelId: LevelId;
  elapsed: number;
  score: number;
  meter: number;            // meter credit so far
  goal: number;
  combo: { count: number; lastBreakAt: number };
  objects: CityObject[];    // dense array; id = index
  selectedFamily: 'rocket' | 'laser' | 'rail';
  activeCatastrophe: CatastropheInstance | null;
  catastropheCharge: Record<string, number>;   // 0..1
  unlockedDuringLevel: string[];
}

interface CityObject {
  id: number;
  archetypeId: string;
  material: 'basic' | 'wood' | 'glass' | 'metal' | 'protected' | 'scenery';
  sizeClass: 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'mega';
  hp: number;
  maxHp: number;            // sizeHP × hpMult (§5.1)
  minPower: 1 | 2 | 3 | 4;
  state: 'intact' | 'cracked' | 'toppling' | 'broken';   // cracked = stage ≥ 1
  stages: number;           // 0–3 damage stages before the break (§5.3)
  stage: number;            // stages reached so far
  parts: PartRef[];         // instance slots in InstancedBatches
  colliderHandle: number;   // fixed (static) or kinematic collider
  mover?: MoverState;       // road/track follower
}
```

There is no ECS library: plain arrays of plain objects, plus systems. `logic/` only sees plain data, which keeps it unit-testable in Node.

### 11.6 Physics and destruction approach

- **Intact objects** are a **fixed** (static) or **kinematic** (vehicles) Rapier body with a compound collider of cuboids and cylinders (simplified from the parts: usually 1–3 colliders). Collider user data maps back to `CityObject.id`. **Weapon targeting uses Rapier queries** (`castRay`, `intersectionsWithRay`, `intersectionsWithShape`), so physics is the single source of truth for hit testing.
- **Rendering intact objects:** each part is one instance in a shared `InstancedBatch` keyed by `(unitShape, materialKind)`, where materialKind is opaque-toon, glass-transparent or emissive. A unit cube scaled by the instance matrix covers every box. The per-instance color comes from `instanceColor`. The **whole city is drawn in roughly 10–20 draw calls.**
- **On break:** free the object's instance slots and collider. For each part, take a pooled **debris body** (dynamic, cuboid or ball collider matching the part's scale), set its pose, and apply the impulse and torque. Debris instances share the same per-(shape, material) instanced batches as intact objects (one draw call per batch instead of two; changed during implementation).
- **Collision groups:** debris ↔ ground, debris ↔ intact objects, debris ↔ debris (on in high/medium quality, off in low), debris ↔ vehicles. Projectiles are not physics bodies (they are simulated kinematically and resolved with ray and sphere queries).
- **Settle and cleanup lifecycle:**
  1. *Active* (dynamic body).
  2. When Rapier puts the body to sleep, or after 4 s below a speed threshold, it becomes *rubble*: the body is removed and the mesh stays as a static instance.
  3. Rubble older than 20 s, or over the rubble cap, *despawns* with a 0.3 s shrink and a sparkle. The oldest goes first.
  4. Glass shards skip rubble and twinkle away after 2 s.
- **Budgets (per quality level):**

| Budget | Low | Medium | High |
|---|---|---|---|
| Active debris bodies | 120 | 250 | 400 |
| Rubble instances | 600 | 1,200 | 2,000 |
| Particles (puff + confetti + sparkle) | 800 | 1,500 | 2,500 |
| Shadow map | off (blob shadows) | 1024 | 2048 |
| Render pixel ratio | 0.85 | 1.0 | min(dpr, 1.5) |
| Debris–debris collisions | off | on | on |

- When a break would exceed the active budget, recycle the oldest active debris into rubble first. If one break alone has more parts than allowed, merge small parts (spawn fewer, larger chunks).
- **PerfGovernor** (quality "auto", **starts at medium**): keep a rolling average of frame time. If it stays above 18 ms (below ~55 fps) for 3 s, step quality down. If it stays below 12 ms for 15 s, step quality up (at most one step per 15 s).
- **No per-frame allocations** in hot loops: reuse temp vectors and matrices from `core/math.ts`. The game pauses (physics and audio) when the tab is hidden.
- **Target hardware: the player's 15" 2015 MacBook Pro running Pop!_OS Linux, with Intel Iris Pro 5200 integrated graphics only** (Haswell GT3e, no AMD chip; confirmed 2026-12-18). It has a quad-core Haswell i7 and 16 GB RAM, so the CPU side (physics, JS) has headroom. The GPU is the bottleneck, especially fill rate (pixels drawn per frame, transparent glass and particles). On Linux it runs the open-source Mesa driver (`crocus` on current Mesa; older systems use `i965`). The browser is Firefox (Pop!_OS default) or Chrome, with a mouse.
- **Retina warning:** the screen is 2880×1800, and with Pop!_OS HiDPI scaling `devicePixelRatio` is 2. Rendering at DPR 2 means 4× the pixels (about 5 megapixels per frame), which this GPU cannot sustain. That is why low and medium quality render at pixel ratio ≤ 1.0. The toon look stays crisp enough, and the HTML UI stays sharp because the browser draws it at full resolution.
- **Targets:** ≥ 55 fps sustained on the target laptop at a full-screen browser window (about 1440×900 CSS pixels) on medium quality; draw calls < 100; triangles < 250k; JS heap stable (no growth over 10 minutes). Thermal throttling is real on a 2015 MacBook: test for 10 minutes, not 1.
- **Browser check on the target:** Firefox `about:support` → *Graphics* (or Chrome `chrome://gpu`) must show hardware-accelerated WebGL with the Mesa Intel driver, not "llvmpipe" or software rendering. If it shows software rendering, fix the browser setting before any performance tuning.

---

## 12. Build and deploy

### 12.1 Tooling

- Node.js **24 LTS** (CI). Local Node 22+ is fine.
- Vite (latest major), TypeScript (strict), Vitest.
- `vite.config.ts`: `base: './'` (relative asset paths work under the Pages subpath `/city-destruction-simulator-game/`), `build.target: 'es2020'`, `test.environment: 'node'`.

### 12.2 npm scripts

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint ."
  }
}
```

Commit `package-lock.json`, because CI uses `npm ci`.

### 12.3 GitHub Actions workflow (`.github/workflows/deploy.yml`)

Runs typecheck, tests and the build on every push and pull request. **Deploys only on pushes to `main`.**

```yaml
name: Build and deploy to GitHub Pages

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages-${{ github.ref }}
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        if: github.event_name != 'pull_request'
        with:
          path: dist

  deploy:
    if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

When implementing, check each action's latest major version (`checkout`, `setup-node`, `upload-pages-artifact`, `deploy-pages`) and bump if newer.

### 12.4 Manual setup steps (one time, by you)

1. ~~**Branch name:** rename `master` → `main`.~~ **Done 2026-12-18**: renamed on GitHub and locally, and `main` is now the default branch. Other clones need `git branch -m master main && git fetch origin && git branch -u origin/main main && git remote set-head origin -a`.
2. **Visibility:** GitHub Pages on a free account requires a **public** repository. This repo is already public.
3. **Enable Pages:** go to Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
4. Push to `main`. Watch the **Actions** tab. When it finishes, the game is at `https://bwheel.github.io/city-destruction-simulator-game/`.
5. (Optional) Settings → Environments → `github-pages` → restrict deployment to the `main` branch.

---

## 13. Development plan (milestones)

Rules for every milestone (for future Claude Code sessions):

- **Read this SPEC first.** Build one milestone per session where possible. Keep `npm run typecheck`, `npm test` and `npm run build` green.
- Pure logic goes in `logic/` and `data/`, with tests. Magic numbers go in `data/tuning.ts`.
- Each milestone ends with: a manual browser check (§14.2 checklist), a commit, and a ticked box in the **Status** list below. If a design decision changes, update this SPEC in the same commit.
- Don't add runtime dependencies beyond three and Rapier without recording why in §15.
- Debug helpers are available behind `?debug` (see `debug/DebugPanel.ts`), and they never touch the real save.

### Status

Code for every milestone was written in one pass on branch `v1-implementation` (2026-12-18). The boxes below stay unticked until each milestone's *Done when* check has been run **on the real laptop / with the real player**, which the implementation session could not do. What was verified there: `npm run typecheck`, `npm test` (96 tests, including the §6.3 invariant with generated cities) and `npm run build` are green, and headless-Chromium smoke runs (software rendering) of menu → map → L1 tutorial → smashing → all 5 catastrophes → meter full → bonus → rescue → unlock cards → results, plus 25 s of `?stress`, show no console errors.

- [ ] M0 Skeleton and deploy — code done; needs Pages enabled (§12.4) and a first push to `main`
- [ ] M1 First smash (playable minimum) — code done
- [ ] M2 Debris performance — code done; needs the 2-minute ≥ 55 fps run on the 2015 MacBook in Firefox
- [ ] M3 Rule of three and first sounds — code done; sounds not yet heard by a person
- [ ] M4 Level flow, save and menus — code done
- [ ] M5 Moving traffic and trains — code done; needs the 5-minute no-stuck-vehicles watch
- [ ] M6 Progression and unlocks — code done
- [ ] M7 Catastrophes I (framework, UFO Grabber, Stomper) — code done; needs mouse feel + fps check
- [ ] M8 Rescue and rebuild — code done
- [ ] M9 Full audio and music — code done; needs a listening pass (levels, clipping, voice on Pop!_OS)
- [ ] M10 Levels 2–3 content — code done; needs the 2–4 minute timing playtest
- [ ] M11 Levels 4–5 content and Catastrophes II — code done; needs a full L1→finale run without `?debug`
- [ ] M12 Onboarding and hints — code done, plus the UI clarity pass (2026-12-19, `plans/ui-clarity-buttons-and-leveling.md`: hover explain, Next Toy badge, padlock rings, meter goal cue, results ring); needs the §14.3 kid playtest
- [ ] M13 Cosmetics, Garage, Settings and parent gate — code done (the Garage "turntable" is the owned vehicles circling on the menu city)
- [ ] M14 Basic toys and damage stages — code done (2026-12-19, `plans/any-weapon-objects-and-destruction-stages.md`); needs the level-length playtest and the §14.3 "which ones can the orange zapper break?" check
- [ ] M15 Polish, performance pass, v1.0 release — not started (needs playtests on the family laptop)

### Milestones

**M0: Skeleton and deploy**
- Vite + TS + Three + Rapier set up. The scene shows a green play mat, a CSS sky and one spinning toy block with a toon material and shadow. Rapier initializes (log its version). Add the workflow, `CLAUDE.md` (conventions plus "read SPEC.md"), a Vitest sample test and `?debug` with an FPS counter.
- *Done when:* `npm run dev` shows the scene; `npm test` passes; a push to `main` deploys and the Pages URL shows the same scene.

**M1: First smash (playable minimum)**
- A hand-placed tiny city: 6 wooden houses, 6 trees and a road (no generator yet, or a minimal one). The Ray Zapper (starter heat ray) fires on click: beam → ray cast → damage → toasty glow and wobble → break into parts as dynamic debris → puff. Score counter in the HUD (`points = maxHP`).
- `logic/damage.ts` and `logic/scoring.ts` exist with tests.
- *Done when:* clicking a house 5 times makes it pop apart with bouncing blocks and the score goes up by 40. Everything is clickable with no errors in the console.

**M2: Debris performance**
- InstancedBatch for intact objects and debris; debris pool; settle → rubble → despawn lifecycle; budgets; PerfGovernor; debug overlay (fps, active bodies, rubble count, draw calls, current quality, and the WebGL renderer string, with a warning on software rendering such as "llvmpipe"). A **stress scene** (`?stress`): as implemented, it loads Robot City (~175 destructibles, more than 60 buildings) with everything unlocked, plus an auto-fire bot that cycles weapons and drops catastrophes.
- *Done when:* 2 minutes of auto-fire on the stress scene holds ≥ 55 fps on medium quality on the **real 2015 MacBook Pro in Firefox** (check `about:support` first, §11.6), and the heap stays flat. Until it's tested there, use a dev machine with 4× CPU throttle as a stand-in.

**M3: Rule of three and first sounds**
- Materials with colors and patterns; Zip Bolt and Foam Rocket (tier 1); weapon bar with 3 buttons; effectiveness matrix (lasers → wood, railguns → glass, rockets → metal); minPower padlock; cursor states and hover highlight; toasty glow, shatter and crumple-pop styles. AudioEngine with pew, sizzle, toast-pop, zip, tinkle, rocket boom, clang, **boing**, clunk and UI click.
- *Done when:* each weapon breaks only its material; mismatches wobble and boing and show the 🔄 hint icon; gated objects show 🔒; tests cover all 9 family × material cells and the power gating.

**M4: Level flow, save and menus**
- `CityGenerator` (seeded) for Train Town; LevelRuntime; Boom Meter; combo; meter full → bonus time → results (no rescue yet); stars. Main menu, Level Map (L1–L2 stubs), Pause. SaveStore with schema, validation, backup and memory fallback; autosave every 10 s.
- *Done when:* you can play L1 from the menu to results and back; reloading the page keeps the lifetime score, best score and stars; save tests pass (round trip, corrupt input, missing storage, defaults); same seed → identical city (test).

**M5: Moving traffic and trains**
- Road graph plus car followers with spacing and intersection reservations; train loop on a track spline; level crossing barrier and bell; wooden bridge; train stops at a broken bridge; respawns; moving objects are destructible and their debris inherits velocity.
- *Done when:* in L1, 6 cars and a train run for 5 minutes with no overlaps or stuck vehicles, cars wait at the crossing, and destroying the bridge makes the next train stop and honk.

**M6: Progression and unlocks**
- `data/unlocks.ts`; `logic/progression.ts`; tiers 2 and 3 for all families; level multiplier; mid-level unlock banner with slow-mo; full unlock card on results; derived unlocks on load; **guarantee-invariant test** (§6.3).
- *Done when:* `?score=N` (debug) shows the correct unlocks for many values of N; the invariant test passes with real generated cities; a new weapon button pops into the bar with fanfare.

**M7: Catastrophes I**
- Catastrophe framework: tray, charge rings, drag-and-drop **and** click-to-place, ghost preview with valid/invalid state, one active at a time, camera ease. Build the **UFO Grabber first** (cursor steering, tractor beam lift, hold, drop with fall damage), then **Stomper**.
- *Done when:* both can be placed with a mouse drag **and** with click-then-click; the UFO follows the mouse smoothly and lifts and drops a full beam of objects; an invalid drop is refused gracefully (red ghost, then return to the tray); performance stays ≥ 55 fps during a full UFO beam and during Stomper in L1.

**M8: Rescue and rebuild**
- RescueSequence: vehicles drive in on roads, sirens and lights, water spray on smoke puffs, rubble vacuum, block-by-block rebuild with rising bloops, line-up and honk; skip button after 3 s; rescue fleet collectibles plus the Tow Truck reward for L1.
- *Done when:* the sequence plays after every level in under 20 s, the city looks fully restored, a skip at any moment leaves a clean state, and no rescue vehicle overlaps a city car (the `?debug` overlay's `rescueOverlap` stays 0).

**M9: Full audio and music**
- The rest of the SFX list (§8.4); sequencer and the menu plus Train Town songs; music ducking; voice cues with jingle fallback; volume settings wired to the buses.
- *Done when:* every event in §8.4 has a sound; no clipping during big chains (limiter on master); the voice toggle works; there is no sound before the first click.

**M10: Levels 2–3 content**
- Dino Park and Construction Zone generators and landmarks; the new archetypes (glass dome, observation tower, cranes, diggers and other site vehicles); site vehicle loops; topple break style; songs for both levels.
- *Done when:* both levels are playable from the Level Map, their goals are reachable with the guaranteed items (invariant test plus a manual run), and each takes 2–4 minutes.

**M11: Levels 4–5 content and Catastrophes II**
- Space Port and Robot City; maglev; Runaway Train, Meteor Shower and **Mixer Bot** (with the transform animation); Mega Tower; rocket launch celebration; finale celebration; songs.
- *Done when:* the whole game can be played from L1 to the finale in one sitting with `?debug` turned off, and Mixer Bot topples the Mega Tower.

**M12: Onboarding and hints**
- The L1 script (§9.2), new-family and first-catastrophe hints, the idle helper and the 4-minute catastrophe boost.
- *Done when:* a fresh save (no tutorial flags) passes the "7-year-old without help" playtest for L1 (§14.3).

**M13: Cosmetics, Garage, Settings and parent gate**
- Toy Box (train paints, cursors, skins), Garage turntable, the full Settings screen, quality selector, screen-shake toggle, and the parent gate with hold-to-reset.
- *Done when:* equipped cosmetics persist across reloads; reset works only through the gate; a child can't trigger a reset by mashing.

**M14: Basic toys and damage stages**
- A fourth material, **basic toys**, that every weapon breaks (§4.1); per-archetype toughness `hpMult` (§5.1); 0–3 visible stages of destruction for every object, replacing the single cracked state (§5.3); new basic archetypes and the three new builders (toy fort, block tower, toy apartment); the level mix moves from mostly basic to mostly restricted (§7).
- *Done when:* every family fully damages basic objects; objects above tiny show their stages visibly and audibly; staged vehicles slow down; the §7 mix test and the §6.3 invariant pass; a 7-year-old can point at the toys the orange zapper breaks (basic *and* wood) without being told.

**M15: Polish, performance pass, v1.0 release**
- Tune numbers from playtests; a perf pass on the target laptop for every level; check browsers: **Firefox and Chrome on the Pop!_OS MacBook first** (required); Chrome, Edge and Safari elsewhere are nice-to-have; favicon and title; tag `v1.0`.
- *Done when:* all §14.2 checklists pass on the family laptop, there are no console errors, and a full playthrough has been watched with the real player.

---

## 14. Testing approach

### 14.1 Unit tests (Vitest, Node environment)

| Module | Must test |
|---|---|
| `logic/damage` | All 9 family × material cells; catastrophes hit all materials; power-gating boundaries (power = minPower works, power < minPower = 0); protected objects never take damage; debris crush cap; every family hits basic toys; stage boundaries for 0–3 stages and skipped stages |
| `logic/scoring` | `points()` with the level multiplier and every combo bracket; combo timeout at exactly 1.5 s; meter credit ignores combo; star thresholds |
| `logic/progression` | Unlocks for a given lifetime score (thresholds inclusive); level unlocking on completion; derived unlocks union the stored list; **guarantee invariant** for all 5 levels using generated cities; thresholds strictly increasing; no duplicate ids |
| `save/*` | Defaults are valid; round trip; corrupt JSON → backup → fresh; validation rejects wrong types; migration chain; memory adapter when localStorage throws; debounce; debug flags never write |
| `city/CityGenerator` | Same seed → identical layout; object counts within ±10% of the level spec; no overlapping footprints; road graph connected; track loop closed; fire and police stations present in every level |
| `data/*` | Every archetype referenced by levels exists; every unlock id resolves to an item; all hex colors valid |

Rendering, physics feel and audio are checked by hand, not unit-tested.

### 14.2 Manual playtest checklist (run at the end of each milestone)

**Always:**
- [ ] `npm run build` and `npm run preview`: the game works from the built files (not only in dev).
- [ ] No errors or warnings in the console during 5 minutes of play.
- [ ] FPS overlay (`?debug`) shows ≥ 55 during heavy destruction on the target laptop.
- [ ] Every action added in this milestone works with a mouse (primary). Click-then-click placement also works.
- [ ] At M2, M7, M11 and M15: play 10 minutes on the **real 2015 MacBook Pro** (Pop!_OS, Firefox) and watch for thermal slowdown.
- [ ] Window resize (small window, then full screen) keeps the HUD usable.

**Milestone-specific:** check the milestone's "Done when" items, plus:
- M3: can you tell the three materials apart with the colors turned off (grayscale screenshot)?
- M4/M6: reload mid-level → the lifetime score is kept; clear localStorage → a fresh start with no errors.
- M7: try to "break" placement: drop off-map, drop on the UI, drop during another catastrophe, rapid clicking.
- M8/M11: skip the rescue sequence at random moments 5 times and confirm the state is clean afterward.
- M13: hammer the parent gate randomly for 30 s and confirm no reset happens.

### 14.3 Kid playtest protocol ("Can a 7-year-old figure this out without help or reading?")

Do this from M4 onward and for every milestone that adds a mechanic. **The adult says nothing except "Have fun!"** Watch for 5–10 minutes and note:

- [ ] Did they find what to click within **10 seconds** of the level starting?
- [ ] Did they switch weapons **on their own** after a boing (within 3 tries)?
- [ ] Did they understand the padlock means "later" (no frustration loops lasting more than 15 s)?
- [ ] Did they find and use a catastrophe without help once it was ready?
- [ ] Did they know when the level was done and how to get to the next one?
- [ ] Did they ever ask "what does this say?" Each time, **write down what they asked about**, and replace that text with an icon.
- [ ] Were they ever scared, upset or bored? (Note the moment.)
- [ ] Did they want to play again? Do they talk about it afterward?
- [ ] Afterward, ask: "What was your favorite thing?" and "What do you wish it had?" Add the answers to the post-v1 list.

---

## 15. Risks and open questions

### Decisions from the owner (2026-12-18)

1. **Rule of three:** lasers beat **wood** (wood can burn), railguns beat **glass**, rockets beat **metal**. Each weapon's color matches its material: orange heat ray, blue bolt, silver rocket. The heat ray is the starter weapon because Level 1 is mostly wood.
2. **Branch:** renamed `master` → `main` (done on GitHub and locally).
3. **No real name** in the game. The player is **"PLAYER 1"** (title badge and finale), set as `PLAYER_LABEL` in `data/tuning.ts`.
4. **Target laptop:** a **15"** 2015 MacBook Pro running Pop!_OS Linux, with **Intel Iris Pro 5200** integrated graphics (no AMD chip). Performance budgets, the pixel-ratio cap and browser checks follow from this (§11.6).
5. **Input:** a mouse. Click-then-click placement stays as a fallback.
6. **UFO Grabber comes first:** it is the first catastrophe to unlock (1,200 ★) and the first one built (M7).

### Assumptions I made (change any of these freely)

1. **Working title "Toy City Kaboom!"** Pick any name you like.
2. **Materials are Wood / Glass / Metal** (not concrete), because 7-year-olds know wooden blocks, glass windows and metal trucks from real toys. Metal's color is silver-gray, the least bright of the three, so each material also gets a pattern. If playtests show metal is hard to read, consider a bolder metal color (e.g. yellow construction metal).
3. **"Burning" wood is cartoon only:** an orange glow, a toasted tint, sparkles and white puffs. Flames never appear (§4.1, §8.3).
4. **Family unlock order is lasers → railguns → rockets**, matching the materials as the levels introduce them (wood → glass → metal). Rockets therefore arrive third, at the start of Construction Zone.
5. **Wooden cars and trains in early levels** so the starter heat ray can smash his favorite things right away. Metal vehicles appear from Level 3.
6. **Mismatched weapons do 0 damage** (wobble and boing only), with one exception: falling debris can crush small things of any material. If that blurs the rule, set `DEBRIS_CRUSH_MAX` to 0.
7. **Unlocks are automatic** at lifetime-score thresholds. There is no shop and no "spending" (no decisions to read, and nothing can be "wasted").
8. **Fire and police stations are protected** along with the rescue vehicles, as the good guys' home.
9. **No toy people in v1.** The city is simply empty toys. (Post-v1: little peg figures hop on a bus and wave goodbye at level start.)
10. **Weapon tiers replace each other.** The button always uses the best one, with no tier picker.
11. **5 levels and 5 catastrophes** for v1, with level order Train → Dino → Construction → Space → Robot (reasons in §7).
12. **Voice cues use the browser's built-in speech.** On Pop!_OS, Firefox may have no voices or only a robotic one (§8.6). Jingles always play, so the voice is optional.
13. **Points on screen get large** (tens of thousands by the finale). I assumed big rolling numbers are exciting even when not fully readable. An alternative is to show stars or coins instead.

### Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Performance on a 2015 MacBook Pro (weak integrated GPU, Retina screen, thermal throttling) | **High** | Render pixel ratio ≤ 1.0 on low and medium, auto quality starting at medium, instancing, pooling and debris budgets; M2 is a dedicated performance milestone tested on the real laptop |
| Browser on Linux falls back to software WebGL | Medium | Check `about:support` / `chrome://gpu` before tuning (§11.6); the debug overlay shows the WebGL renderer string and warns on "llvmpipe" |
| Physics jank (tunneling, jitter, explosions of stacked bodies) | Medium | Fixed step, CCD on fast debris only, debris spawned slightly separated, max velocity clamp |
| Too much reading creeps in during development | Medium | The kid playtest protocol each milestone; a UI rule that no screen needs words to work |
| Scope creep (it's a hobby project) | High | Strict milestones; post-v1 list below; content milestones come after systems |
| Kid gets frustrated by gating | Low–medium | Gated objects are always *teasers*, never needed for the goal (invariant test); hints; no fail state |
| Losing progress if browser data is cleared | Low | Accepted for v1. Post-v1: an export/import "save code" in the parent area |
| Rapier / Three major API changes | Low | Pin versions in package.json; upgrade deliberately |
| Audio autoplay blocked | Certain | The AudioContext is created or resumed on the first click (the Play button) |

### Open questions

None right now. Add new ones here as they come up during development.

### Post-v1 ideas (explicitly out of scope for v1)

Extra themes (Airport, Snowy Town, Volcano Island, Moon Base, Harbor); Sandbox / Free Play mode; more rescue vehicles (street sweeper, recycling truck, ambulance-free "Fix-It Van"); more catastrophes (Wrecking-Ball Crane, Rocket Launch Shockwave, Volcano Burp, Bubble Flood); toy figures waving goodbye; a photo mode; day/night; seasonal decorations; a save export code; Playwright smoke test in CI; gamepad support; a city builder where he places his own buildings and then smashes them.

---

## Appendix A: Tuning constants (`src/data/tuning.ts`)

| Constant | Value | Section |
|---|---|---|
| `HP_TINY` / `HP_BASE_SMALL` / `HP_CLASS_FACTOR` | 5 / 10 / 4 | 5.1 |
| `RESCUE_SCALE` / `CREW_HALF_W` | 1.5 / 1.36 m | 2, 5.5 |
| `PULL_OVER_GAP_M` / `CURB_LIMIT_M` | 0.15 m / 4.8 m | 5.5 |
| `YIELD_EASE_RATE` / `YIELD_STEER_MAX` / `YIELD_LEAD_S` | 6 /s / 0.35 rad / 0.8 s | 5.5 |
| `TIER_DAMAGE_FACTOR` | 4 | 4.3 |
| `FAMILY_BASE_DAMAGE` | rocket 10, laser 8, rail 15 | 4.3 |
| `LEVEL_MULTIPLIER_BASE` | 2 | 6.1 |
| `COMBO_WINDOW_S` | 1.5 | 6.1 |
| `COMBO_BRACKETS` | [[1,1],[5,2],[10,3],[20,5]] | 6.1 |
| `LEVEL_GOALS` | 800, 2,500, 7,000, 20,000, 55,000 | 6.3 |
| `GOAL_MAX_FRACTION_OF_AVAILABLE` | 0.6 | 6.3 |
| `STAR_FACTORS` | 1.0, 1.5, 2.2 | 6.3 |
| `BONUS_TIME_S` | 30 | 2 |
| `STAGES_BY_SIZE` | tiny 0, small 1, medium 2, large+ 3 | 5.3 |
| `STAGE_LEAN_DEG` / `STAGE_DARKEN` | [0, 2, 4, 6] / [0, 0.05, 0.1, 0.15] | 5.3 |
| `STAGE_CORE_VOLUME_FRACTION` | 0.4 | 5.3 |
| `STAGE_SMOKE_PUFF_EVERY_S` / `STAGE_DIZZY_EVERY_S` / `STAGE_IDLE_WOBBLE_EVERY_S` | 2 / 0.35 / 1.3 | 5.3 |
| `VEHICLE_STAGE_SPEED` | [1, 0.8, 0.65, 0.5] | 5.3 |
| `HP_MULT_MAX` | 3 | 5.1 |
| `MATERIAL_MIX_TOLERANCE` (test only) | 10 percentage points | 7 |
| `DEBRIS_CRUSH_MAX` | 20 | 4.1 |
| `DEBRIS_SETTLE_S` / `RUBBLE_LIFETIME_S` / `GLASS_SHARD_LIFETIME_S` | 4 / 20 / 2 | 11.6 |
| `MAX_ROCKETS_IN_FLIGHT` | 12 | 4.3 |
| `HINT_IDLE_S` / `CATASTROPHE_HINT_S` / `SLOW_LEVEL_BOOST_S` | 10 / 25 / 240 | 2, 9.2 |
| `AUTOSAVE_INTERVAL_S` | 10 | 10 |
| `PERF_DOWN_MS` / `PERF_UP_MS` | 18 / 12 | 11.6 |
| `MAX_FLASH_HZ` | 3 | 8.1 |
| `HOVER_EXPLAIN_DELAY_S` / `HOVER_VOICE_ONCE` | 0.4 / true | 9 |
| `METER_TRAIL_BREAKS` / `METER_TRAIL_S` / `METER_GOAL_CUE_S` | 5 / 0.7 / 2.4 | 9.1 |
| `RESULTS_RING_STEP_S` | 0.9 | 9.3 |
| `PLAYER_LABEL` | `'PLAYER 1'` | 1, 9.3 |
| `DEFAULT_QUALITY` (auto start) | medium | 11.6 |

## Appendix B: Resources

- Three.js docs: https://threejs.org/docs/ and examples: https://threejs.org/examples/ (see `InstancedMesh`, `MeshToonMaterial`, the shadows examples)
- Rapier JS guide: https://rapier.rs/docs/user_guides/javascript/getting_started_js and API: https://rapier.rs/javascript3d/
- Vite: https://vite.dev/guide/ and static deploy: https://vite.dev/guide/static-deploy
- Vitest: https://vitest.dev/guide/
- Web Audio API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API
- "A Tale of Two Clocks" (audio scheduling): https://web.dev/articles/audio-scheduling
- SpeechSynthesis (MDN): https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis
- GitHub Pages with Actions: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- `actions/deploy-pages`: https://github.com/actions/deploy-pages
- WCAG flashing guideline (3 flashes/s): https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold

## Appendix C: Glossary

- **Boom Meter:** the level's progress bar. It fills with the meter credit of broken objects.
- **Lifetime score (★):** all points ever earned, never spent. It drives unlocks.
- **Family / tier:** weapon group (rocket, laser, rail) and its upgrade level (1–3).
- **Power / minPower:** the damage source's strength and the object's gate.
- **Part:** one primitive block of an object. It renders as an instance and becomes a debris piece.
- **Debris → rubble → despawn:** the lifecycle of a broken part (§11.6).
- **Protected:** good-guy objects that are never damaged.
