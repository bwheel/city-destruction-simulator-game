// Entry: init Rapier, open the save (in-memory for debug flags), start the game.
import './ui/styles.css';
import { DebugPanel } from './debug/DebugPanel';
import { LEVEL_IDS, type LevelId } from './data/levels';
import { Game, type DebugFlags } from './game/Game';
import { initRapier } from './physics/PhysicsWorld';
import { localStorageAdapter, MemoryStorage, normalize, SaveStore } from './save/SaveStore';
import { Voice } from './audio/voice';

function readFlags(): DebugFlags {
  const q = new URLSearchParams(location.search);
  const level = q.get('level');
  const score = q.get('score');
  return {
    debug: q.has('debug'),
    stress: q.has('stress'),
    unlockAll: q.has('unlockAll'),
    score: score !== null && Number.isFinite(Number(score)) ? Math.max(0, Number(score)) : null,
    level: level && (LEVEL_IDS as readonly string[]).includes(level) ? (level as LevelId) : null,
  };
}

async function boot(): Promise<void> {
  const flags = readFlags();
  const R = await initRapier();
  const usesDebugSave = flags.debug || flags.stress || flags.unlockAll || flags.score !== null || flags.level !== null;
  // Debug flags never touch the real save.
  const storage = usesDebugSave ? new MemoryStorage() : (localStorageAdapter(globalThis.localStorage) ?? new MemoryStorage());
  const store = new SaveStore(storage, { voiceAvailable: Voice.available() });
  if (flags.unlockAll || flags.stress) {
    store.data.lifetimeScore = Math.max(store.data.lifetimeScore, 100000);
    for (const id of LEVEL_IDS) store.data.levels[id].unlocked = true;
  }
  if (flags.score !== null) store.data.lifetimeScore = flags.score;
  if (flags.level) store.data.levels[flags.level].unlocked = true;
  normalize(store.data);
  // everything unlocked by a debug score counts as already celebrated (no card avalanche)
  if (usesDebugSave) store.data.celebrated = [...store.data.unlocked];

  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const ui = document.getElementById('ui') as HTMLElement;
  const game = new Game(canvas, ui, store, R, flags);
  // voices often load late; turn voice on the first time they appear (fresh saves only)
  if (!Voice.available() && store.loadedFrom === 'fresh') {
    Voice.onVoices(() => {
      if (Voice.available()) {
        store.data.settings.voice = true;
        game.voice.enabled = true;
      }
    });
  }
  game.start();
  if (flags.debug || flags.stress) new DebugPanel(game);
  (window as unknown as { __game?: Game }).__game = game;
}

boot().catch((err) => {
  console.error(err);
  const b = document.getElementById('boot');
  if (b) b.innerHTML = '<div style="font:800 28px system-ui;color:#1E2A4A;text-align:center">Oops! Please reload.</div>';
});
