# Plan: clearer buttons and a visible way to level up

2026-12-19

## Goal

A 7-year-old who can't read yet should be able to tell:

1. **What each button does** before pressing it.
2. **What finishing this level needs** (fill the Boom Meter).
3. **What the next new toy is and how close it is** (lifetime ★ unlocks).

Everything stays icon-, colour-, motion- and sound-first (CLAUDE.md). No new text is required to play.

Done when:

- [ ] Every HUD and menu button explains itself on hover with an animation or a short voice line. No reading is needed.
- [ ] During a level the player can always see how far they are from the next unlock and what it is.
- [ ] Locked weapons, catastrophes and levels show what unlocks them.
- [ ] The results screen shows the progress made toward the next unlock.
- [ ] The kid-playtest checks in SPEC §14.3 pass: "found what to click within 10 s", "knew when the level was done and how to get to the next one", and no "what does this say?" questions.
- [ ] `npm run typecheck`, `npm test` and `npm run build` are green, and SPEC.md §9 is updated in the same commit.

## What's unclear today (from reading the code)

| # | Problem | Where |
|---|---|---|
| 1 | **Buttons have no hover explanation.** `button()` only sets `aria-label`. A kid hovering ⟲, ➕ or 🏠 gets a bounce and a click sound, and nothing that says what the button does. | `src/ui/dom.ts:19` |
| 2 | **The unlock score is hidden.** The HUD's ★ number is the *level* score (`hud.setScore(lvl.score)`). Unlocks are driven by the *lifetime* score (`save.lifetimeScore`), which is never shown anywhere. The player has no idea that "more smashing = new weapons". | `src/game/Game.ts:761-765` |
| 3 | **Two progress ideas share one icon.** The level score and the Boom Meter both go up when you smash, and the unlock thresholds are also ★. Nothing tells them apart. | `Hud.ts`, `BoomMeter.ts` |
| 4 | **Locked weapons show a padlock and nothing else.** There's no "you'll get this soon" hint or progress toward it. | `src/ui/WeaponBar.ts` |
| 5 | **Locked catastrophes are completely hidden** until unlocked, so the tray gives no sense that more is coming. | `src/ui/CatastropheTray.ts:26` |
| 6 | **The Boom Meter has no "this is the goal" cue** after the Level 1 tutorial pulse. The checkered flag is the only clue that filling it ends the level. | `src/ui/BoomMeter.ts` |
| 7 | **Locked islands on the Level Map** say "Later!" but don't show that finishing the previous island unlocks them. | `src/ui/screens/Screens.ts:80` |
| 8 | **Results reward cards** for rescue vehicles all use the generic `fireTruck` icon. Tier-up cards don't show "your heat ray got bigger". | `Screens.ts` `rewardIcon()` |
| 9 | **Weapon tier pips** (1–3 dots) don't say anything to a kid. They don't read as "power level". | `WeaponBar.ts` |

## Proposed changes

These are the defaults I'd build. The questions below may change them.

### A. Hover "what does this do?" for every button

- Add an optional `explain` argument to `button()` in `src/ui/dom.ts`. On hover (after about 0.4 s, so it doesn't fire on every pass), it shows:
  - a **mini animated picture bubble** above the button (for example ⟲ shows a tiny city spinning, 🏠 shows the camera swooping back, ⏸ shows the game freezing), and
  - optionally a **voice line** ("Spin!", "Zoom in!", "Go home!") through the existing voice system. It plays once per button per session so it doesn't nag.
- Weapon buttons: hovering shows the **material it beats** (a wood/glass/metal block popping apart) plus the weapon's name by voice ("Ray Zapper!").
- Catastrophe buttons: hovering shows a **ghost hand dragging** it onto the city (reusing `Hud.ghostHand`), plus its name by voice.
- New tuning constants: `HOVER_EXPLAIN_DELAY_S` and `HOVER_VOICE_ONCE`.

### B. A visible "next toy" progress tracker (how to level up)

- Add a **"Next Toy" badge** to the HUD, top left under the score: the icon of the next unlock (as a silhouette) inside a ring that fills as the lifetime score approaches its threshold.
- When the ring fills: the silhouette pops into colour, the existing unlock banner plays, and the badge moves on to the next unlock.
- Add a pure helper `nextUnlock(lifetime): { def, fraction } | null` to `src/logic/progression.ts`, with unit tests.
- Emit the lifetime score through the existing `scoreChanged` event. It already carries `lifetime`, so the HUD only needs to listen.

### C. Tell the two meters apart

- **Boom Meter = "finish this level".** It always ends in the checkered flag. Add a gentle flag wave plus an arrow pulse at level start (every level, not just the tutorial), and a sparkle trail from each break into the meter for the first few breaks of each level.
- **Next Toy ring = "get new stuff".** Use a gift-box icon in its own colour (not ★), so it never looks like the meter.
- The level score number stays as is.

### D. Locked things show when they unlock

- **Locked weapon buttons:** the padlock badge gets a small fill ring showing progress to that weapon's threshold. On hover the voice says "Keep smashing!".
- **Catastrophe tray:** show the **next** locked catastrophe as a dark silhouette with a padlock and a progress ring (only the next one, to keep the tray small).
- **Level Map:** a locked island shows a dotted arrow from the previous island plus a checkered flag, meaning "finish that one first".

### E. Results screen shows progress

- Under the stars, show the **Next Toy ring filling up** with the points just earned. If it crosses a threshold, it bursts into the unlock card.
- Give each rescue-vehicle reward card its own icon (tow truck, helicopter and so on) instead of the generic fire truck.
- Tier-up cards show the weapon icon **growing** with an extra pip, to show "your weapon got stronger".

### F. Tier pips → power stars

- Replace the dots with 1–3 small lightning bolts or stars that bounce when a new tier lands. (See question Q6.)

## Questions for you: what would make it clearer?

Answer as many as you like. Each one has my suggested default in **bold**.

**Buttons**

- **Q1. Hover help style.** What should a kid get when hovering a button?
  - (a) **Animated picture bubble plus a voice line once**
  - (b) Picture bubble only, no voice
  - (c) Voice only
  - (d) A short word label too (e.g. "ZOOM"). Your son is in 2nd grade, so could he read one-word labels, or should we stay icon-only?
- **Q2. Which buttons confuse him most today?** Have you watched him play? Any button he never pressed, or pressed and didn't understand (camera ⟲ ⟳ ➕ ➖ 🏠, ⏸, 🏁 finish, the catastrophe tray, weapon tier pips)? Those get priority.
- **Q3. Camera buttons.** Are the rotate and zoom buttons needed on screen at all, or does he just use the mouse wheel? We could **keep them but make them smaller and greyer** so the weapon and catastrophe buttons stand out, or hide them behind one 🎥 button.

**Levelling up**

- **Q4. What does "level up" mean to him?** Is the confusing part:
  - (a) **how to finish a level and get to the next island** (Boom Meter)
  - (b) how to get new weapons and catastrophes (lifetime score)
  - (c) both?
- **Q5. Next Toy tracker.** Should the HUD show:
  - (a) **just the next unlock** (one silhouette and a ring)
  - (b) a row of the next 3 unlocks
  - (c) nothing in the HUD, only on the results screen and level map?
- **Q6. Weapon power.** How should tier be shown on the weapon button?
  - (a) **1–3 stars/bolts**
  - (b) the button itself grows bigger each tier
  - (c) the weapon icon changes (small ray gun → big ray gun → rainbow ray gun)
- **Q7. Should he see a number for the unlock target** (e.g. "4,500")? Or is a filling ring enough? Big numbers may be exciting even if he can't read them yet (SPEC §15, assumption 13). **Default: ring only, no target number.**
- **Q8. Locked catastrophes.** Show **only the next one as a silhouette** (default), all of them as silhouettes, or keep them hidden as a surprise?

**General**

- **Q9. Voice.** Firefox on Pop!_OS may have no voices or only a robotic one (SPEC §8.6). Does voice actually work on his laptop? If not, hover help must lean on animation and sound effects only.
- **Q10. Anything else he's asked "what does this do?" about?** Per SPEC §14.3, each such question should become an icon or animation, so any notes from his play sessions help here.

## Decisions used for the first build (2026-12-19)

No answers to the questions above had come in, so the build uses every **bold default**:

- Q1 (a): picture bubble plus a voice line, once per button per session. No word labels.
- Q3: camera buttons stay as they are, but each one now explains itself on hover.
- Q4 (c): both. The Boom Meter gets a goal cue every level, and the Next Toy badge shows the lifetime progress.
- Q5 (a): only the next unlock, as one silhouette in a ring.
- Q6 (a): 1–3 power stars on the button.
- Q7: a ring only, with no target number.
- Q8: only the next locked catastrophe, as a silhouette.
- Q9: every voice line has a picture bubble too, so hover help still works with no voice.

Q2 and Q10 need a play session to answer. Their answers can reorder or trim the hover pictures later; the mapping is data in `src/data/uiExplain.ts`.

## Implementation order

Each step is small and shippable on its own:

1. `nextUnlock()` helper and tests in `src/logic/progression.ts` (pure).
2. The Next Toy HUD badge (B), driven by `scoreChanged.lifetime`.
3. Progress on locked weapons and the catastrophe silhouette (D).
4. Hover explain in `button()` plus per-button explain data (A). The explain mapping goes in `src/data/` so it stays pure.
5. Boom Meter goal cue at level start (C).
6. Results screen progress ring and the reward icon fixes (E).
7. Level Map locked-island cue (D).
8. Tier pips → power stars (F).
9. Update SPEC.md §9.1, §9.2 and §9.3, then do a kid playtest per §14.3.

## Files touched

- `src/ui/dom.ts`: hover-explain support in `button()`
- `src/ui/Hud.ts`: Next Toy badge
- `src/ui/WeaponBar.ts`: lock progress ring, power stars
- `src/ui/CatastropheTray.ts`: next-locked silhouette
- `src/ui/BoomMeter.ts`: level-start goal cue
- `src/ui/screens/Screens.ts`: results progress, reward icons, level-map locked cue
- `src/ui/icons.ts`: gift box, rescue vehicle icons, mini hover animations
- `src/ui/styles.css`: bubbles, rings, silhouettes
- `src/logic/progression.ts` and `progression.test.ts`: `nextUnlock()`
- `src/data/tuning.ts`: hover delay, ring sizes
- `src/data/` (new `uiExplain.ts`): button → explain animation and voice line
- `src/game/Game.ts`: wiring to the HUD (listens on the bus)
- `SPEC.md`: §9 updates

## Out of scope

- New tutorial levels or a separate "how to play" screen.
- Changing unlock thresholds or the scoring formulas.
- Text-based tooltips as the *only* explanation.
