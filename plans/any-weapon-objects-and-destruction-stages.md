# Plan: any-weapon buildings and vehicles, with stages of destruction

2026-12-19

## Goal

Add a fourth kind of city object, **basic toys** (material id `basic`), that *every* weapon can break. Basic objects:

- vary in toughness (some take more hits than others, and pay more points), and
- fall apart in **visible stages** (bits pop off, the roof slides, it leans and wobbles), so a kid can see "nearly there!" without a health bar.

Levels start out mostly basic, and each level after that has more **restricted** objects. Restricted objects are today's WOOD / GLASS / METAL. Only the matching weapon family (the "special weapon") or a catastrophe can break them, and minPower gating still applies.

The gameplay effect: Level 1 is "everything smashes!" For the rest of the game the rule of three goes from *the* rule to a skill that matters more on each level.

Done when:

- [ ] A basic object takes full damage from lasers, bolts and rockets, and never boings.
- [ ] Within a size class, basic archetypes have different HP (×1 to ×3), and points scale with it.
- [ ] Every object above *tiny* shows 1 to 3 damage stages before it breaks. Each stage is visible and audible. A basic vehicle slows down as it gets more damaged.
- [ ] The share of meter value that comes from restricted objects goes up every level (about 30% → 85%). A unit test checks this against the generated cities.
- [ ] The §6.3 invariant `goal(L) ≤ 0.6 × availableValue(L)` still passes.
- [ ] A 7-year-old can tell basic from restricted by look alone (see §14.3 kid playtest).
- [ ] `npm run typecheck`, `npm test` and `npm run build` are green, and SPEC.md (§4.1, §5.1–5.3, §6.1, §7, Appendix A, §13) is updated in the same commit.

## How it fits what exists

From reading the code, the hooks are already in place:

| Today | Where | What changes |
|---|---|---|
| `MaterialId = 'wood' \| 'glass' \| 'metal'`, `effective()` checks `FAMILY_BEATS` | `src/data/materials.ts`, `src/logic/damage.ts:43` | Add `'basic'`. `effective()` returns true for every family. |
| HP comes only from size class (`hpForSize`) | `src/data/archetypes.ts:27` | Add a per-archetype `hpMult`. |
| One damage stage: `'cracked'` below 50% (`CRACKED_THRESHOLD`), handled by `crack()` | `src/logic/damage.ts:75`, `src/systems/DamageSystem.ts:156` | Generalise to N stages. |
| Catastrophes already bypass materials, and minPower already gates | `src/logic/damage.ts:52` | No change. Restricted means "matching family or catastrophe" already. |
| `objectCracked` event exists, but nobody listens to it | `src/core/events.ts:14` | Replace it with `objectStage`. Add audio and effects listeners. |
| Rebuild creates fresh objects, so detached parts reset for free | `src/systems/RescueSequence.ts:281` | No change. |
| `materialMix` per level is informational only | `src/data/levels.ts:57` | Becomes `[P, W, G, M]` and is checked by a test. |

## Design

### 1. The BASIC material

| Material | Look | Pattern (for colour-blind players) | Beaten by |
|---|---|---|---|
| **BASIC** (new) | Bright glossy primary paint (red, yellow, green, purple), like plastic toy blocks | **Two-tone checker** (none of wood stripes, glass shine streaks or metal bolt dots uses this) | **Every weapon** |
| WOOD / GLASS / METAL | unchanged | unchanged | matching family or catastrophe |

- **Data:** in `materials.ts`, `MaterialId` gets `'basic'`. `MaterialDef.beatenBy` becomes `Family | 'any'`. `MATERIALS.basic` gets the checker colours. `FAMILY_BEATS` stays as it is (each family still "owns" one restricted material).
- **Damage:** `effective(family, 'basic') === true`. A basic object never returns `mismatch`. minPower still applies (basic objects are minPower 1 by default, so they are never padlocked in practice).
- **Break flavour follows the weapon:** a basic object breaks in the style of whatever hit it last. Laser gives toasted splinter sparks, bolt gives a sparkle shatter, rocket gives a crumple-pop and bolts, and a catastrophe gives a plain pop. So every weapon feels good on basic toys, and nothing new needs to be learned.
- **Rendering:** a new part `Kind` `'basic'` (`src/city/builders/kit.ts:8`), with a checker `CanvasTexture` in `src/render/materials.ts` and colours in `src/render/palette.ts`. It costs one more instanced batch per shape (+5 draw calls). If PerfGovernor shows that matters, fall back to the `'plain'` kind plus the checker on body parts only.
- **Cursor and weapon bar:** hovering a basic object is always `ok` with any weapon. On the weapon bar, add a small checker swatch next to each button's own material swatch: "this one works on basic toys too".
- **Audio:** a basic hit plays a plastic *bonk*, and a basic break plays a bright *pop* with confetti. Today `AudioGlue.ts:17` switches on material, so basic gets its own branch.

### 2. Toughness: HP that varies within a size class

- `ArchetypeDef.hpMult?: 1 | 1.5 | 2 | 3` (default 1).
- New pure helper `hpFor(def) = round(hpForSize(def.size) × (def.hpMult ?? 1))`. It replaces `hpForSize(def.size)` wherever an object's max HP is set (`CityScene`, and `availableValue` in `progression.ts:80`).
- The multiplier tops out at ×3, below the ×4 jump between size classes, so a size class still means roughly "which weapon tier one-shots this".
- Points and meter credit already equal `maxHP × …`, so tougher objects pay more automatically.
- Toughness has to be **visible**, never a number. Tougher toys look chunkier: thicker walls, bigger corner blocks, a fort with battlements. A kid also learns toughness from the stages: "that one has 3 wobbles before it pops".

### 3. Stages of destruction (applies to every material)

One system replaces `cracked` for basic *and* restricted objects. Restricted objects get the same treat, and keeping one code path is simpler.

**Stage count:** a new `ArchetypeDef.stages` field (0 to 3). The default comes from size in `tuning.ts`:

| Size | Default stages | Thresholds (fraction of max HP) |
|---|---|---|
| tiny | 0 | breaks on the first hit, as today |
| small | 1 | 50% (today's crack) |
| medium | 2 | 67%, 33% |
| large / huge / mega | 3 | 75%, 50%, 25% |

Tough archetypes (`hpMult ≥ 2`) can set `stages: 3` even when they are medium.

**Pure logic (`src/logic/damage.ts`):**
- `DamageTarget` gains `stages: number` and `stage: number`.
- New `stageForHp(hp, maxHp, stages): number` returns `floor((1 − hp/maxHp) × (stages + 1))`, clamped to `0..stages`.
- `applyDamage` returns `stageFrom` and `stageTo` instead of `crackedNow`. One big hit can skip stages. The system then plays every skipped stage at once, so no visuals are lost.
- `ObjectState` keeps `'intact' | 'cracked' | 'toppling' | 'broken'`, with `cracked` meaning `stage ≥ 1`. That keeps `alive` and `targetable` (`CityObject.ts:83`) and the rescue check unchanged.

**What each stage looks like** (`DamageSystem.applyStage(obj, stage, at)`, which replaces `crack()`):

| Stage | Parts that pop off | Pose | Extra (cartoon only) |
|---|---|---|---|
| 1 "dented" | small trim: chimney, shutters, signs, mirrors | lean 2° | darken 5%, small puff |
| 2 "wobbly" | the top section: roof, upper floor, cab roof | lean 4° | darken 10%, a white cartoon smoke puff every 2 s |
| 3 "barely standing" | one side wall, or a wheel that rolls away | lean 6°, slow idle wobble | darken 15%, **dizzy stars** circling the top |
| break | everything left, in the existing break styles | | |

**Which parts go at which stage.** A pure function, `assignStages(parts, stages)` in a new `src/logic/stages.ts`, takes `{ p, s, tag, stage? }[]` and returns a stage per part:
1. If a builder set `stage` on a part (a new optional `Part.stage` in `kit.ts`), use it.
2. Otherwise rank the peelable parts. Skip parts with a `tag` (animation pivots), and always keep the core: the largest parts that together hold ≥ 40% of the volume. Rank the rest top-first (by max y), then smallest first, and split them evenly across the stages.
3. The result is deterministic, so it can be unit tested and stays stable across replays. It is computed once in `CityScene` when an object spawns. No per-frame work and no allocations in the hot loop.

Give the key builders hand-tuned `stage` tags (cottage, shop, barn, cars, bus, trucks, block tower). Every other builder uses the automatic fallback.

**Vehicles:** a moving vehicle sheds parts in the same way. Each stage also scales its speed by `VEHICLE_STAGE_SPEED = [1, 0.8, 0.65, 0.5]`, so it limps and puffs. `TrafficSystem` reads the speed factor from the car. Cars behind it already keep their gap, so they slow down too. Trains keep their speed (one damaged carriage slowing the whole train looks odd).

**Toppling objects:** stages play first. The break at 0 HP still starts the topple.

**Scoring:** stages give **no** meter credit, so the §6.3 goal maths is unchanged. Each stage does show a small "+" pop and a rising *clunk* (pitch goes up by stage), which gives a reward beat on tough objects. A score-only stage bonus can come later if playtesting asks for it (decision 3).

**Event:** `objectCracked { id, at }` becomes `objectStage { id, at, stage, stages, material }`. Audio, effects and hints listen to it. The kid-logic voice line on the final stage could be a "one more!" giggle.

### 4. New basic archetypes

Most of these reuse existing builders through a repaint. A new `ArchetypeDef.basicFrom?: string` means "build that archetype, then repaint it". In `builders/index.ts`, `build()` calls the base builder, then `repaintBasic(parts, rng)`. That turns `wood`, `metal` and `plain` body parts into the `basic` kind with seeded primary colours, and turns glass windows into plain light-yellow windows, so a basic house never shows a "glass" cue.

| Id | From | Size | hpMult | Stages | Moves | Levels |
|---|---|---|---|---|---|---|
| `basic_bench`, `basic_mailbox` | bench, mailbox | tiny | 1 | 0 | no | 1–3 |
| `basic_car` | wood_car | small | 1 | 1 | road | 1–3 |
| `basic_kiosk` | ticket_booth | small | 1.5 | 1 | no | 1–4 |
| `basic_cottage` | cottage | medium | 1 | 2 | no | 1–5 |
| `basic_shop` | shop | medium | 1 | 2 | no | 1–5 |
| `basic_traincar` | wood_traincar | medium | 1 | 2 | track | 1–3, 5 |
| `basic_bus` | bus | medium | 1.5 | 2 | road | 2–5 |
| `basic_truck` | dump_truck | medium | 1.5 | 2 | road / site | 3 |
| **`toy_fort`** (new builder) | | medium | **2** | 3 | no | 2–4 |
| `basic_barn` | barn | large | 1 | 3 | no | 1–2 |
| **`block_tower`** (new builder: stacked toy blocks; each stage knocks off a layer) | | large | **1.5** | 3 | no | 1–5 |
| **`toy_apartment`** (new builder: chunky 4-storey block) | | large | **2** | 3 | no | 3–5 |
| `basic_hover_car` | hover_car | small | 1 | 1 | road | 5 |

Landmarks (clock tower, Mega Tower, launch rocket and the rest) stay restricted. They are the "special" targets.

### 5. Level mix: basic first, restricted later

`LevelDef.materialMix` becomes `[basic, wood, glass, metal]` in percent of **meter value**. Measuring by value, not by count, matches what the kid feels: big things count.

| # | Level | Basic | Wood | Glass | Metal | Restricted share | Why |
|---|---|---|---|---|---|---|---|
| 1 | Train Town | 70 | 20 | 5 | 5 | 30% | "Everything smashes!" Wood teaches the toasty heat ray. Glass and metal stay as teasers. |
| 2 | Dino Park | 55 | 15 | 25 | 5 | 45% | Glass arrives with the Zip Bolt |
| 3 | Construction Zone | 40 | 10 | 10 | 40 | 60% | Metal arrives with the rockets |
| 4 | Space Port | 25 | 5 | 40 | 30 | 75% | The special weapons matter now |
| 5 | Robot City | 15 | 10 | 30 | 45 | 85% | The finale: rule of three plus catastrophes |

To hit these numbers:
- Rework `archetypeWeights`, `smallWeights`, `vehicleCounts.cars`, `trains` and a few landmarks in `src/data/levels.ts`. For example, L1 lots become mostly `basic_cottage` / `basic_shop` / `block_tower`, L1 cars become `{ basic_car: 5, wood_car: 1 }`, and the L1 train gets `basic_traincar` carriages behind a wooden engine.
- Add a test (below) that generates each city and checks the mix is within ±10 points of the target, so the numbers cannot quietly drift.

**Balance check:** basic objects raise `availableValue` a lot in L1–L3, because the starter laser can now break them. The invariant gets *safer*, but levels get faster. Recommendation: keep the goals as they are (unlock thresholds are tied to them), check the level length in the playtest, and only then lower `targetObjects` or the basic weights if a level is over in under 2 minutes.

### 6. Hints and onboarding

- `progression.ts`: `breakableWith('basic', p, unlocked)` is true when *any* unlocked weapon has power ≥ p. `weaponFor(material, minPower, unlocked, prefer?)` takes the currently selected family as `prefer`. For basic it returns `prefer`, so hints never ask the kid to switch weapons for no reason.
- `Game.ts:1106`, the L1 tutorial arrow: today `preferBig` only accepts wood. Change it to "basic or wood, medium or bigger".
- `Game.ts:1132`, the new-family hint: unchanged. It points at the newly unlocked family's restricted material, which is the point of that hint.
- `Game.ts:1171`, the idle hint: when the target is basic, don't pulse any button (any weapon works).
- `Game.ts:1191`, the stress bot: basic objects keep the current family.
- `Game.ts:1063`: `swap` can't happen for basic, so no change.

### 7. Debug

- In `?debug`, the DebugPanel's hover line shows `hp/maxHp`, `stage/stages` and the material.
- New debug flag `?mix`: logs each level's computed `[P, W, G, M]` value share to the console. Handy while tuning weights.

## Tuning constants (`src/data/tuning.ts`)

```ts
// any-weapon objects and stages (SPEC §5.3)
export const STAGES_BY_SIZE = { tiny: 0, small: 1, medium: 2, large: 3, huge: 3, mega: 3 } as const;
export const STAGE_LEAN_DEG = [0, 2, 4, 6] as const;
export const STAGE_DARKEN = [0, 0.05, 0.1, 0.15] as const;
export const STAGE_CORE_VOLUME_FRACTION = 0.4;   // parts kept for the final break
export const STAGE_SMOKE_PUFF_EVERY_S = 2;
export const VEHICLE_STAGE_SPEED = [1, 0.8, 0.65, 0.5] as const;
export const HP_MULT_MAX = 3;
export const MATERIAL_MIX_TOLERANCE = 10;        // percentage points, test only
```

Remove `CRACKED_THRESHOLD` once nothing uses it.

## Tests and verification

### Unit tests (pure code only)

- `damage.test.ts`
  - Every family hits `basic` for full damage. A basic object never returns `mismatch`.
  - `stageForHp` boundaries for 0, 1, 2 and 3 stages.
  - A big hit that skips stages reports `stageFrom = 0, stageTo = 3`.
  - Catastrophe and debris rules are unchanged for basic.
- `stages.test.ts` (new): `assignStages` is deterministic, never assigns tagged parts, keeps ≥ 40% of the volume for the break, and puts top parts before lower ones.
- `progression.test.ts`: `breakableWith('basic', 1, {laser1})` is true. `weaponFor('basic', …, prefer)` returns `prefer`. The existing availableValue invariant still passes.
- `data.test.ts`: `hpFor` respects `hpMult` and the ×3 cap. Every `basicFrom` points to an archetype that has a builder. Every archetype's `stages` is in 0..3.
- `CityGenerator.test.ts`: generate each level, sum meter value per material, and assert it is within `MATERIAL_MIX_TOLERANCE` of `materialMix`. Also assert the restricted share goes up strictly from level to level.

### In the game

- `?level=train-town`: almost everything pops with the starter laser. A basic cottage shows 2 stages and the block tower loses layers.
- `?level=space-port&unlockAll`: the laser on a habitat dome still boings. Basic buses limp and slow the traffic behind them.
- `?stress` on Robot City: stage effects stay within budget (PerfGovernor shouldn't step down any more often than before).
- Rescue rebuild: staged objects come back whole.
- Kid playtest (§14.3): "Which ones can the orange zapper break?" The kid should point at basic *and* wood without being told.

## Implementation order

1. **Pure data and logic:** `materials.ts`, `archetypes.ts` (`hpMult`, `stages`, `basicFrom`, `hpFor`), `logic/damage.ts` stages, new `logic/stages.ts`, `progression.ts`, `hints.ts`, and the tests. Keep the game compiling by mapping the old `crackedNow` call site.
2. **Look:** the `'basic'` kind, checker texture, palette, `repaintBasic`, and the three new builders (`toy_fort`, `block_tower`, `toy_apartment`) with stage tags.
3. **Runtime:** `CityScene` computes stages per object and `hpFor`. `DamageSystem.applyStage` replaces `crack()`. Basic break flavour follows the weapon. Add the `objectStage` event, then audio (clunk pitch, plastic bonk and pop) and effects (smoke puffs, dizzy stars). Add the vehicle speed factor in `TrafficSystem`.
4. **Levels:** rebalance the weights in `levels.ts` until the mix test passes, then playtest the level lengths.
5. **Hints and UI:** the Game.ts hint tweaks, the checker swatch on the weapon bar, and the debug panel line.
6. **SPEC.md:** §4.1 (basic row in both tables), §5.1 (hpMult), §5.2 (basic archetypes), §5.3 (stages replace cracked), §7 (new mix table), Appendix A, and §13 status (add M14 "Basic toys and damage stages").

## Files touched

| File | Change |
|---|---|
| `src/data/materials.ts` | `basic` material, `beatenBy: 'any'` |
| `src/data/archetypes.ts` | `hpMult`, `stages`, `basicFrom`, `hpFor`, new basic entries |
| `src/data/levels.ts` | 4-way `materialMix`, reworked weights and vehicles |
| `src/data/tuning.ts` | constants above |
| `src/logic/damage.ts` (+ test) | basic effectiveness, `stageForHp`, stage result |
| `src/logic/stages.ts` (+ test, new) | `assignStages` |
| `src/logic/progression.ts` (+ test) | basic in `breakableWith` / `weaponFor`, `hpFor` in `availableValue` |
| `src/logic/hints.ts` (+ test) | pass the preferred family through |
| `src/city/builders/kit.ts` | `'basic'` kind, optional `Part.stage` |
| `src/city/builders/index.ts` | `basicFrom` repaint path |
| `src/city/builders/buildings.ts`, `vehicles.ts` | stage tags; `toy_fort`, `block_tower`, `toy_apartment` |
| `src/city/CityObject.ts`, `CityScene.ts` | `stage`, `stages`, per-part stage, `hpFor` |
| `src/systems/DamageSystem.ts` | `applyStage`, weapon-flavoured basic breaks |
| `src/systems/TrafficSystem.ts` | per-stage speed factor |
| `src/core/events.ts` | `objectStage` replaces `objectCracked` |
| `src/audio/AudioGlue.ts`, `sfx.ts` | bonk, pop, stage clunk |
| `src/render/materials.ts`, `palette.ts`, `effects/Effects.ts` | checker texture, basic colours, dizzy stars |
| `src/ui/WeaponBar.ts` | checker swatch |
| `src/game/Game.ts` | hint and onboarding tweaks |
| `src/debug/DebugPanel.ts` | hp/stage readout, `?mix` |
| `SPEC.md` | sections listed above |

## Decisions (owner, 2026-12-19)

1. **"Special weapon" means the matching weapon family.** Restricted objects use today's rules: orange zapper for wood, blue bolt for glass, silver rocket for metal, or any catastrophe. No new weapon.
2. **Stages apply to every object**, basic and restricted alike, through one system.
3. **Stages give no meter credit.** Each stage shows a visual "+" pop and plays a rising clunk. A score-only stage bonus can come later if playtesting asks for it.
4. **No forced requirement in later levels.** Later levels just have more restricted objects (the §5 mix table). Basic toys alone may be enough to fill the meter. The "no fail states" pillar wins.
5. **The kid-facing name is "basic toys".** The code uses `basic` as the material id, and SPEC.md calls them "basic toys". The game itself still shows them by look (bright paint, checker pattern), never by text.

## Out of scope

- A visible HP bar (stages replace it).
- New restricted materials beyond wood, glass and metal.
- Repair or regeneration of staged objects during play.
- Changing the level goals or unlock thresholds (only after playtesting, as a separate change).
