# Toy City Kaboom!

A 3D toy-city smashing game for the browser, made for one very important 2nd grader.

Blast wooden houses into bouncing blocks, knock toy trains off their tracks, and drop a UFO, a wind-up dinosaur or a meteor shower on the city. Fill the Boom Meter and the fire trucks and police cars roll in to rebuild everything, block by block. Nobody gets hurt, nobody loses, and the city always comes back.

**Play it:** https://bwheel.github.io/city-destruction-simulator-game/ (once GitHub Pages is turned on; see [Deploying](#deploying)).

## How to play

You don't need to read to play. The game teaches itself with arrows, colours, sounds and a friendly voice.

| To… | Do this |
|---|---|
| Blast something | Left-click it (hold to keep firing) |
| Pick a weapon | Click one of the three big buttons at the bottom, or press `1` `2` `3` |
| Drop a catastrophe | Drag its button onto the city, or click the button and then click the city |
| Zoom | Mouse wheel, or the ➕ ➖ buttons |
| Turn the city | The ⟲ ⟳ buttons, or drag with the right mouse button |
| Pause | The ⏸ button, or `Esc` |

**Matching colours is the trick.** Each weapon matches one kind of toy:

- 🟠 **Heat ray** → wooden toys
- 🔵 **Zip bolt** → glass toys
- 🔴 **Foam rockets** → metal toys

The crosshair shows whether you can smash what you're pointing at. If it shows a different weapon's icon, switch to that weapon. A padlock means you'll get a stronger weapon later. A gold shield means it's a good-guy toy (fire station, rescue vehicles) and can't be smashed.

**Levels:** Train Town → Dino Park → Construction Zone → Space Port → Robot City. Finishing a level opens the next one. Your total score unlocks bigger weapons, catastrophes and new looks along the way.

## For grown-ups

- **Computer:** it's built for an older laptop (a 2015 MacBook Pro running Pop!_OS) with a mouse, in Firefox or Chrome. In Firefox, check `about:support` → *Graphics* to make sure hardware acceleration is on, or it will run slowly.
- **Saving:** progress saves automatically in the browser (`localStorage`) and is kept between visits. Clearing the site's data in the browser erases it.
- **Settings and reset:** ⚙ (on the main menu or the pause menu) has volume, music and sound-effect sliders, voice and screen-shake switches, and a quality setting. The **Grown-ups** button asks a multiplication question and then asks you to hold a button for a few seconds. Behind it are "reset progress" and the version number.
- **No accounts, ads or network calls.** Everything runs in the browser. The game always calls the player "PLAYER 1" and never asks for a name.

## Running it on your computer

You need [Node.js](https://nodejs.org/) 24 or newer.

```sh
npm install
npm run dev        # start a dev server, then open the URL it prints
```

Other commands:

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Typecheck, then build the site into `dist/` |
| `npm run preview` | Serve the built `dist/` locally |

### Debug flags

Add these to the URL, e.g. `http://localhost:5173/?debug&unlockAll`. Any debug flag uses a throwaway in-memory save, so it never touches your kid's real progress.

| Flag | Effect |
|---|---|
| `?debug` | FPS and draw-call overlay, plus buttons to add score, unlock everything and jump to any level |
| `?unlockAll` | Everything unlocked |
| `?score=N` | Start with a lifetime score of N |
| `?level=<id>` | Jump straight into a level (`train-town`, `dino-park`, `construction-zone`, `space-port`, `robot-city`) |
| `?stress` | The biggest city with everything unlocked and an auto-fire bot, for performance testing |

## How it's built

- [Three.js](https://threejs.org/) for 3D graphics, [Rapier](https://rapier.rs/) for physics, TypeScript, built with Vite. Those two libraries are the only runtime dependencies.
- There are no image or audio files. The toys are built from simple shapes, and every sound effect, song and jingle is synthesized live with the Web Audio API. The voice uses the browser's built-in speech.
- Each city is generated from a fixed seed, so a level looks the same every time.

```
src/
  data/      levels, weapons, unlocks, tuning numbers (pure, tested)
  logic/     scoring, damage, hints, progression rules (pure, tested)
  save/      saving and loading progress
  core/      game loop, event bus, maths helpers, pools
  city/      city generator and the toy objects
  physics/   Rapier world and debris
  render/    scene, camera, materials, effects
  systems/   weapons, damage, traffic, trains, catastrophes, rescue
  audio/     sound effects, music and voice
  ui/        HUD, menus and screens
  game/      Game.ts, which ties it all together
  debug/     the ?debug panel
```

**[SPEC.md](SPEC.md) is the full design document** and the source of truth: gameplay, every weapon and level, the scoring numbers, the architecture and the development plan. If you change how the game works, update SPEC.md too.

## Deploying

Every push to `main` builds the game and publishes it to GitHub Pages through GitHub Actions (`.github/workflows/deploy.yml`). One-time setup: in the repository's **Settings → Pages**, set *Source* to **GitHub Actions**.

## Status

Version 1 is fully written and passes its automated tests and headless browser runs. It still needs testing on the real laptop (speed and sound) and a playtest with the actual player. [SPEC.md § 13](SPEC.md#13-development-plan-milestones) tracks what's left.

## License

[Apache 2.0](LICENSE)
