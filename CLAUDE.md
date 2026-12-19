# Toy City Kaboom! — notes for Claude Code

**Read `SPEC.md` first.** It is the single source of truth. Build milestone by milestone (§13) and update SPEC.md in the same commit when a design decision changes.

## Commands
- `npm run dev` — Vite dev server
- `npm run typecheck` / `npm test` / `npm run build` — keep all three green
- Debug URL flags: `?debug` (overlay + panel), `?stress` (stress scene), `?unlockAll`, `?score=N`, `?level=<id>` — debug flags use an in-memory save and never touch the real one.

## Conventions
- TypeScript strict + `noUncheckedIndexedAccess`. Runtime deps: `three` and `@dimforge/rapier3d-compat` only.
- `src/data/` and `src/logic/` are **pure** (no three/rapier imports) and unit-tested (`*.test.ts` next to the code).
- Every magic number goes in `src/data/tuning.ts`.
- Systems talk through the typed event bus (`src/core/events.ts`); audio, UI and save only listen.
- No per-frame allocations in hot loops: reuse temp objects from `src/core/math.ts`.
- Kid-first UI: icons, colours, motion and sound. Text is never required. No flames, no realistic explosions, nobody gets hurt.
- The player is always "PLAYER 1" (`PLAYER_LABEL`). Never put a real name in the game.
