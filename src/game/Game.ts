// Top-level game: state machine (§11.5), input (§3), per-frame update order (§11.4), level flow (§2), unlocks (§6.4).
import { Object3D, Vector3 } from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { wireAudio } from '../audio/AudioGlue';
import { Music } from '../audio/music';
import { Sfx } from '../audio/sfx';
import { Voice } from '../audio/voice';
import { generateCity, type CityLayout } from '../city/CityGenerator';
import type { CityObject } from '../city/CityObject';
import { CityScene } from '../city/CityScene';
import { EventBus } from '../core/events';
import { Loop } from '../core/loop';
import { CATASTROPHES, type CatastropheId } from '../data/catastrophes';
import { TRAIN_PAINT_COLORS, type CosmeticSlot } from '../data/cosmetics';
import { levelDef, LEVEL_IDS, type LevelId } from '../data/levels';
import { FAMILY_BEATS, FAMILY_ORDER, FAMILY_VOICE, familyBeating, type Family } from '../data/materials';
import { rescueRewardFor } from '../data/rescue';
import {
  AUTOSAVE_INTERVAL_S,
  BONUS_TIME_S,
  CATASTROPHE_START_CHARGED,
  INTRO_S,
  METER_TRAIL_BREAKS,
  PLAYER_LABEL,
  RESCUE_OVERLAP_CHECK_M,
  RESCUE_SKIP_AFTER_S,
  SLOW_LEVEL_BOOST_S,
  SLOW_LEVEL_RECHARGE_FACTOR,
  UNLOCK_SLOWMO_S,
  UNLOCK_SLOWMO_SCALE,
} from '../data/tuning';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { cursorStateFor, type CursorState } from '../logic/damage';
import { decideHint, pickHintTarget, type HintCandidate } from '../logic/hints';
import { bestWeapon, completeLevel, progressTo, unlockedCatastrophes, unlocksBetween } from '../logic/progression';
import { CATASTROPHE_LIST } from '../data/catastrophes';
import type { WeaponBarState } from '../ui/WeaponBar';
import { comboMultiplier, starsFor } from '../logic/scoring';
import { DebrisSystem } from '../physics/DebrisSystem';
import { PhysicsWorld, type Rapier } from '../physics/PhysicsWorld';
import type { SaveStore } from '../save/SaveStore';
import { Actor } from '../render/Actor';
import { CameraRig } from '../render/CameraRig';
import { Effects } from '../render/effects/Effects';
import { Ghost } from '../render/Ghost';
import { qualityBudget, Renderer, type QualityLevel } from '../render/Renderer';
import { CatastropheSystem, type Placement } from '../systems/CatastropheSystem';
import { DamageSystem } from '../systems/DamageSystem';
import { RescueSequence } from '../systems/RescueSequence';
import { TrafficSystem } from '../systems/TrafficSystem';
import { TrainSystem } from '../systems/TrainSystem';
import { WeaponSystem } from '../systems/WeaponSystem';
import { Cursor } from '../ui/Cursor';
import { h, uiSound } from '../ui/dom';
import { Hud } from '../ui/Hud';
import { CATASTROPHE_ICON, FAMILY_ICON } from '../ui/icons';
import * as Screens from '../ui/screens/Screens';
import { LevelRuntime, type LevelSummary } from './LevelRuntime';
import { PerfGovernor } from './PerfGovernor';

export type GameStateKind = 'boot' | 'menu' | 'levelMap' | 'playing' | 'paused' | 'bonus' | 'rescue' | 'results';

export interface DebugFlags {
  debug: boolean;
  stress: boolean;
  unlockAll: boolean;
  score: number | null;
  level: LevelId | null;
}

const MENU_LEVEL: LevelId = 'train-town';

export class Game {
  state: GameStateKind = 'boot';
  readonly bus = new EventBus();
  readonly renderer: Renderer;
  readonly rig = new CameraRig();
  readonly physics: PhysicsWorld;
  readonly fx: Effects;
  readonly debris: DebrisSystem;
  readonly scene: CityScene;
  readonly damage: DamageSystem;
  readonly weapons: WeaponSystem;
  readonly traffic: TrafficSystem;
  readonly trains: TrainSystem;
  readonly catastrophes: CatastropheSystem;
  readonly rescue: RescueSequence;
  readonly ghost = new Ghost();
  readonly audio = new AudioEngine();
  readonly sfx: Sfx;
  readonly music: Music;
  readonly voice = new Voice();
  readonly hud: Hud;
  readonly cursor = new Cursor();
  readonly perf: PerfGovernor;
  readonly loop: Loop;
  level: LevelRuntime | null = null;
  layout: CityLayout | null = null;
  private loadedLevel: LevelId | null = null;
  private screenEl: HTMLElement | null = null;
  private screenStack: Array<() => void> = [];

  // input
  private mouseX = 0;
  private mouseY = 0;
  private ndcX = 0;
  private ndcY = 0;
  private overCanvas = false;
  private firing = false;
  private dragButton = -1;
  private lastDragX = 0;
  private lastDragY = 0;
  private ground = new Vector3();
  private hasGround = false;
  private hovered: CityObject | null = null;

  // catastrophe placement
  private placing: CatastropheId | null = null;
  private placingMode: 'drag' | 'click' | null = null;
  private placement: Placement = { ok: false, x: 0, z: 0, y: 0, heading: 0 };
  private dragPrev = new Vector3();
  private dragHeading: number | null = null;

  // timers
  private autosaveT = 0;
  private hintT = 0;
  private hintPulseT = 0;
  private slowmoT = 0;
  private rescueT = 0;
  /** debug: most city cars seen overlapping the ground crew in one frame of this rescue (should stay 0) */
  private rescueOverlap = 0;
  private hardWiggle: string | null = null;
  private tutorialArrow: CityObject | null = null;
  private newFamilyHint: Family | null = null;
  private newFamilyT = 0;
  private dragDemo = false;
  private firstLockHover = false;
  private firstMismatchHover = false;
  private menuSpin = 0;
  private garageActors: Actor[] = [];
  private garageT = 0;
  private pendingUnlockCards: string[] = [];
  private v = new Vector3();
  private stressT = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly uiRoot: HTMLElement,
    readonly store: SaveStore,
    R: Rapier,
    readonly flags: DebugFlags,
  ) {
    this.renderer = new Renderer(canvas);
    this.physics = new PhysicsWorld(R);
    this.fx = new Effects(this.renderer.scene);
    this.debris = new DebrisSystem(this.physics, this.renderer.batches);
    this.debris.onDespawn = (p) => this.fx.sparkle(p.x, p.y + 0.2, p.z, 2, '#FFFFFF', 0.3, 0.3);
    this.scene = new CityScene(this.renderer.batches, this.physics);
    this.damage = new DamageSystem(this.scene, this.debris, this.fx, this.physics, this.bus);
    this.weapons = new WeaponSystem(this.rig.camera, this.physics, this.damage, this.fx, this.scene, this.bus);
    this.renderer.scene.add(this.rig.camera);
    this.weapons.addToScene((g) => this.renderer.scene.add(g));
    this.traffic = new TrafficSystem(this.scene, this.bus);
    this.trains = new TrainSystem(this.scene, this.damage, this.traffic, this.bus);
    const add = (o: Object3D): void => {
      this.renderer.scene.add(o);
    };
    this.catastrophes = new CatastropheSystem(this.scene, this.damage, this.physics, this.fx, this.bus, this.renderer.batches, add);
    this.rescue = new RescueSequence(this.scene, this.debris, this.fx, this.bus, this.renderer.batches);
    add(this.ghost.group);
    this.sfx = new Sfx(this.audio);
    this.music = new Music(this.audio);
    this.perf = new PerfGovernor((q) => this.applyQuality(q));
    if (this.renderer.softwareRendering) this.perf.maxLevel = 'low';

    this.hud = new Hud(
      {
        pause: () => this.pause(),
        finish: () => this.finishBonus(),
        skip: () => this.rescue.skip(),
        selectFamily: (f) => this.selectFamily(f),
        rotate: (d) => this.rig.rotateStep(d),
        zoom: (d) => this.rig.zoomStep(d),
        home: () => this.rig.home(),
        tray: {
          begin: (id) => this.beginPlacing(id as CatastropheId, 'drag'),
          move: (x, y) => this.setPointer(x, y),
          drop: (x, y, onTray) => this.dropPlacing(x, y, onTray),
          toggleArm: (id) => this.toggleArm(id as CatastropheId),
          demo: (id, on) => this.catastropheDemo(id, on),
        },
      },
      (x, y, z) => this.project(x, y, z),
    );
    this.hud.el.style.display = 'none';
    uiRoot.appendChild(this.hud.el);
    uiRoot.appendChild(this.cursor.el);
    this.cursor.show(false);
    uiSound.click = () => this.sfx.uiClick();
    uiSound.hover = () => this.sfx.uiHover();
    uiSound.say = (t) => this.voice.say(t);

    wireAudio(this.bus, this.audio, this.sfx, this.voice);
    this.wireGameEvents();
    this.wireInput();
    this.applySettings();

    this.loop = new Loop({
      fixed: () => this.fixed(),
      frame: (dt, realDt) => this.frame(dt, realDt),
    });
  }

  get save(): Screens.ScreenHost['save'] {
    return this.store.data;
  }

  private get unlockedSet(): Set<string> {
    return new Set(this.save.unlocked);
  }

  // ------------------------------------------------------------------ boot

  start(): void {
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.loadCity(MENU_LEVEL);
    this.loop.start();
    document.getElementById('boot')?.classList.add('gone');
    if (this.flags.level) this.startLevel(this.flags.level);
    else if (this.flags.stress) this.startLevel('robot-city');
    else this.showMenu();
  }

  private resize(): void {
    this.renderer.resize();
    const w = this.canvas.clientWidth || window.innerWidth;
    const hgt = this.canvas.clientHeight || window.innerHeight;
    this.rig.resize(w / Math.max(1, hgt));
  }

  private applyQuality(q: QualityLevel): void {
    this.renderer.applyQuality(q);
    const b = qualityBudget(q);
    this.debris.activeBudget = b.activeDebris;
    this.debris.rubbleBudget = b.rubble;
    this.physics.debrisDebris = b.debrisDebris;
    this.fx.setBudget(b.particles);
  }

  private applySettings(): void {
    const s = this.save.settings;
    this.audio.setVolumes(s.master, s.music, s.sfx);
    this.voice.enabled = s.voice;
    this.rig.shakeEnabled = s.screenShake;
    if (s.quality === 'auto') {
      this.perf.enabled = true;
      this.perf.reset(this.renderer.softwareRendering ? 'low' : this.perf.level);
    } else {
      this.perf.enabled = false;
      this.perf.reset(s.quality);
    }
    const eq = this.save.equipped;
    this.weapons.applySkins(eq.rocketSkin, eq.laserSkin);
    this.cursor.setSkin(eq.cursor);
  }

  /** Audio can only start after a user gesture (first click anywhere). */
  private gesture(): void {
    this.audio.unlock();
    this.music.ensure();
  }

  // ------------------------------------------------------------------ city loading

  private loadCity(id: LevelId): void {
    this.catastrophes.clear();
    this.rescue.clear();
    this.clearGarage();
    this.damage.clear();
    this.weapons.clearRockets();
    this.debris.clear();
    this.physics.reset();
    this.renderer.batches.clear();
    this.fx.clear();
    this.hovered = null;
    const def = levelDef(id);
    const layout = generateCity(def, { trainPaint: TRAIN_PAINT_COLORS[this.save.equipped.trainPaint] });
    this.layout = layout;
    this.scene.load(layout);
    this.traffic.load(layout);
    this.trains.load(layout);
    this.catastrophes.load(layout);
    this.renderer.setupForCity(layout.bounds, layout.ground.color, layout.ground.grid);
    let cx = 0;
    let cz = 0;
    for (const o of layout.objects) {
      cx += o.x;
      cz += o.z;
    }
    const n = Math.max(1, layout.objects.length);
    this.rig.frameCity(layout.bounds, { x: cx / n, z: cz / n });
    this.loadedLevel = id;
  }

  // ------------------------------------------------------------------ screens

  private host(): Screens.ScreenHost {
    return {
      root: this.uiRoot,
      save: this.save,
      sfx: {
        jingle: (k) => this.sfx.jingle(k),
        drumroll: (d) => this.sfx.drumroll(d),
        ding: (c) => this.sfx.comboDing(c),
        siren: (k) => (k === 'police' ? this.sfx.policeSiren() : k === 'fire' ? this.sfx.fireSiren() : this.sfx.carBeep()),
      },
      voice: (t) => this.voice.say(t),
    };
  }

  private setScreen(el: HTMLElement | null): void {
    this.screenEl?.remove();
    this.screenEl = el;
  }

  private showMenu(): void {
    this.state = 'menu';
    this.level = null;
    this.damage.level = null;
    this.hud.el.style.display = 'none';
    this.cursor.show(false);
    this.canvas.classList.remove('no-cursor');
    this.weapons.setGunVisible(false);
    if (this.loadedLevel !== MENU_LEVEL) this.loadCity(MENU_LEVEL);
    this.rig.home();
    this.music.play('menu');
    this.setScreen(
      Screens.mainMenu(this.host(), {
        play: () => {
          this.gesture();
          this.showLevelMap();
        },
        map: () => {
          this.gesture();
          this.showLevelMap();
        },
        toybox: () => {
          this.gesture();
          this.showToyBox(() => this.showMenu());
        },
        garage: () => {
          this.gesture();
          this.showGarage();
        },
        settings: () => {
          this.gesture();
          this.showSettings(() => this.showMenu());
        },
      }),
    );
  }

  private showLevelMap(): void {
    this.state = 'levelMap';
    this.setScreen(
      Screens.levelMap(this.host(), this.save.currentLevel, {
        pick: (id) => this.startLevel(id),
        back: () => this.showMenu(),
      }),
    );
  }

  private showToyBox(back: () => void): void {
    this.setScreen(
      Screens.toyBox(this.host(), {
        equip: (slot: CosmeticSlot, value: string) => {
          (this.save.equipped as Record<string, string>)[slot] = value;
          this.applySettings();
          this.store.save();
        },
        back,
      }),
    );
  }

  private showGarage(): void {
    this.clearGarage();
    const owned = this.save.rescueFleet;
    const c = this.layout ? { x: (this.layout.bounds.x0 + this.layout.bounds.x1) / 2, z: (this.layout.bounds.z0 + this.layout.bounds.z1) / 2 } : { x: 0, z: 0 };
    owned.forEach((id, i) => {
      const a = new Actor(this.renderer.batches, id);
      a.show();
      const ang = (i / owned.length) * Math.PI * 2;
      a.pos.set(c.x + Math.sin(ang) * 9, id === 'helicopter' ? 4 : 0, c.z + Math.cos(ang) * 9);
      a.rotY = ang + Math.PI / 2;
      a.sync();
      this.garageActors.push(a);
    });
    this.garageT = 0;
    this.setScreen(
      Screens.garage(this.host(), {
        tap: (id) => {
          const i = owned.indexOf(id);
          if (id === 'fire-engine') this.sfx.fireSiren();
          else if (id === 'police-car') this.sfx.policeSiren();
          else this.sfx.carBeep();
          const a = this.garageActors[i];
          if (a) this.fx.sparkle(a.pos.x, 3, a.pos.z, 10, '#FFD23F', 2, 0.6);
        },
        back: () => {
          this.clearGarage();
          this.showMenu();
        },
      }),
    );
  }

  private clearGarage(): void {
    for (const a of this.garageActors) a.hide();
    this.garageActors = [];
  }

  private showSettings(back: () => void): void {
    this.setScreen(
      Screens.settings(this.host(), {
        change: () => {
          this.applySettings();
          this.store.save();
        },
        back,
        grownups: () =>
          this.setScreen(
            Screens.parentGate(this.host(), {
              reset: () => {
                this.store.reset();
                this.applySettings();
              },
              back: () => this.showSettings(back),
            }),
          ),
        voiceAvailable: Voice.available(),
      }),
    );
  }

  // ------------------------------------------------------------------ level flow

  startLevel(id: LevelId): void {
    if (!this.save.levels[id].unlocked) return;
    this.setScreen(null);
    this.loadCity(id);
    const def = levelDef(id);
    const lvl = new LevelRuntime(def, this.save.lifetimeScore);
    this.level = lvl;
    this.damage.level = lvl;
    this.damage.scoring = true;
    this.save.currentLevel = id;
    this.save.levels[id].plays += 1;
    this.store.save();
    const unlocked = this.unlockedSet;
    for (const c of unlockedCatastrophes(unlocked)) lvl.catastropheCharge[c.id] = CATASTROPHE_START_CHARGED ? 1 : 0;
    lvl.selectedFamily = 'laser';
    // the newest family the child hasn't tried yet starts selected and pulsing
    for (const f of FAMILY_ORDER) {
      if (bestWeapon(f, unlocked) && !this.save.tutorial.seenFamilies.includes(f)) {
        this.newFamilyHint = f;
        this.newFamilyT = 0;
      }
    }
    this.refreshWeapon();
    this.hud.el.style.display = '';
    this.hud.clearTransient();
    this.hud.setScore(0, true);
    this.hud.setMode('intro');
    this.hud.tray.setUnlocked(unlockedCatastrophes(unlocked).map((c) => c.id));
    this.lifetimeAtStart = this.save.lifetimeScore;
    this.refreshProgress();
    this.hud.meter.bonus(null);
    this.canvas.classList.add('no-cursor');
    this.cursor.show(true);
    this.weapons.setGunVisible(true);
    this.rig.startIntro(4);
    this.state = 'playing';
    this.autosaveT = 0;
    this.hintT = 0;
    this.tutorialArrow = null;
    this.firing = false;
    this.music.play(def.musicTrackId);
    this.bus.emit('levelStarted', { levelId: id });
    // Level 1 onboarding: only the score and an arrow at a big wooden house
    if (id === 'train-town' && !this.save.tutorial.firstBreak) {
      this.hud.minimal(true);
      const t = this.hintTarget(true);
      if (t) {
        this.tutorialArrow = t;
        this.hud.pointArrowAt({ x: t.pos.x, y: t.height + 1, z: t.pos.z });
        setTimeout(() => this.voice.say('Click here!'), 2500);
      }
    } else this.hud.minimal(false);
    if (this.flags.stress) this.stressT = 0;
    // every level: once the intro fly-in ends, the Boom Meter's flag waves and an arrow points at it
    const started = this.level;
    setTimeout(() => {
      if (this.level === started && this.state === 'playing' && this.save.tutorial.firstBreak) this.hud.meter.goalCue();
    }, INTRO_S * 1000);
  }

  private restartLevel(): void {
    const id = this.level?.levelId ?? this.save.currentLevel;
    this.startLevel(id);
  }

  private pause(): void {
    if (this.state !== 'playing' && this.state !== 'bonus') return;
    const resumeTo = this.state;
    this.state = 'paused';
    this.firing = false;
    this.cursor.show(false);
    this.canvas.classList.remove('no-cursor');
    this.store.save();
    const show = (): void =>
      this.setScreen(
        Screens.pauseMenu(this.host(), {
          resume: () => {
            this.setScreen(null);
            this.state = resumeTo;
            this.cursor.show(true);
            this.canvas.classList.add('no-cursor');
          },
          restart: () => this.restartLevel(),
          map: () => {
            this.hud.el.style.display = 'none';
            this.showLevelMap();
          },
          settings: () => this.showSettings(show),
        }),
      );
    show();
  }

  private onMeterFull(): void {
    const lvl = this.level!;
    if (lvl.meterFull) return;
    lvl.meterFull = true;
    lvl.bonusRemaining = BONUS_TIME_S;
    this.state = 'bonus';
    this.hud.setMode('bonus');
    this.hud.meter.pulse();
    const c = this.rig.target;
    for (let i = 0; i < 5; i++) setTimeout(() => this.fx.confettiBurst(c.x + (Math.random() - 0.5) * 30, 18 + Math.random() * 8, c.z + (Math.random() - 0.5) * 30, 50, 1.6), i * 180);
    this.bus.emit('meterFull', {});
  }

  private finishBonus(): void {
    if (this.state !== 'bonus' && this.state !== 'playing') return;
    const lvl = this.level!;
    this.state = 'rescue';
    this.firing = false;
    this.cancelPlacing();
    this.damage.scoring = false;
    this.catastrophes.clear();
    this.weapons.clearRockets();
    this.weapons.setGunVisible(false);
    this.hud.setMode('rescue');
    this.hud.pointArrowAt(null);
    this.hud.ghostHand(null, null);
    this.cursor.show(false);
    this.canvas.classList.remove('no-cursor');
    this.scene.setHighlight(null, this.hovered);
    this.hovered = null;
    this.rig.home();
    this.rescueT = 0;
    this.rescueOverlap = 0;
    const finale = lvl.levelId === 'robot-city';
    if (finale) this.music.play('finale');
    this.bus.emit('levelComplete', { levelId: lvl.levelId });
    this.rescue.onDone = () => this.afterRescue();
    this.rescue.start(this.layout!, this.save.rescueFleet, { launchRocket: lvl.levelId === 'space-port', finale });
  }

  private afterRescue(): void {
    const lvl = this.level!;
    const stars = starsFor(lvl.score, lvl.meter, lvl.goal);
    const done = completeLevel(this.save.levels, lvl.levelId, lvl.score, stars);
    let rescueReward: string | null = null;
    if (done.firstCompletion) {
      rescueReward = rescueRewardFor(lvl.levelId);
      if (rescueReward && !this.save.rescueFleet.includes(rescueReward)) this.save.rescueFleet.push(rescueReward);
    }
    if (done.nextLevel) this.save.currentLevel = done.nextLevel;
    this.store.save();
    this.store.flush();
    const summary: LevelSummary = {
      levelId: lvl.levelId,
      score: lvl.score,
      meter: lvl.meter,
      goal: lvl.goal,
      stars,
      newBest: done.newBest,
      firstCompletion: done.firstCompletion,
      unlocks: [...lvl.unlockedDuringLevel],
      rescueReward,
      nextLevel: done.nextLevel,
      finale: lvl.levelId === 'robot-city',
      lifetimeBefore: this.lifetimeAtStart,
      lifetimeAfter: this.save.lifetimeScore,
    };
    const next = (): void => this.showResults(summary);
    if (summary.finale) {
      this.bigBanner(`★ YOU DID IT, ${PLAYER_LABEL}! ★`);
      this.voice.say('You did it!');
      this.sfx.jingle('complete');
      setTimeout(() => this.showUnlockCards(next), 3200);
    } else this.showUnlockCards(next);
  }

  /** Full celebration cards for every unlock not yet celebrated (always shown before results). */
  private showUnlockCards(then: () => void): void {
    this.pendingUnlockCards = this.save.unlocked.filter((id) => !this.save.celebrated.includes(id));
    const step = (): void => {
      const id = this.pendingUnlockCards.shift();
      if (!id) {
        then();
        return;
      }
      this.state = 'results';
      this.setScreen(
        Screens.unlockCard(this.host(), id, () => {
          if (!this.save.celebrated.includes(id)) this.save.celebrated.push(id);
          this.store.save();
          step();
        }),
      );
    };
    step();
  }

  private showResults(summary: LevelSummary): void {
    this.state = 'results';
    this.hud.el.style.display = 'none';
    this.setScreen(
      Screens.results(this.host(), summary, {
        next: () => (summary.nextLevel ? this.startLevel(summary.nextLevel) : this.showLevelMap()),
        replay: () => this.startLevel(summary.levelId),
        home: () => this.showMenu(),
      }),
    );
  }

  private bigBanner(text: string): void {
    const b = h('div', 'banner');
    b.style.animationDuration = '3.2s';
    const t = h('div', 'scorebig', text);
    t.style.cssText = 'font-size:56px;color:#FFD23F;-webkit-text-stroke:3px #1E2A4A;paint-order:stroke fill;text-shadow:0 6px 0 #1E2A4A;white-space:nowrap';
    b.appendChild(t);
    this.uiRoot.appendChild(b);
    setTimeout(() => b.remove(), 3300);
  }

  // ------------------------------------------------------------------ weapons

  private refreshWeapon(): void {
    const lvl = this.level;
    if (!lvl) return;
    const unlocked = this.unlockedSet;
    if (!bestWeapon(lvl.selectedFamily, unlocked)) lvl.selectedFamily = 'laser';
    const w = bestWeapon(lvl.selectedFamily, unlocked);
    this.weapons.family = lvl.selectedFamily;
    this.weapons.setWeapon(w);
    this.weapons.setGunVisible(this.state === 'playing' || this.state === 'bonus' || this.state === 'boot');
  }

  /** weapon bar state, refreshed when unlocks or the lifetime score change (not every frame) */
  private readonly barState: WeaponBarState = {
    selected: 'laser',
    tiers: { laser: 0, rail: 0, rocket: 0 },
    names: { laser: null, rail: null, rocket: null },
    lockProgress: { laser: 0, rail: 0, rocket: 0 },
  };
  /** lifetime score when the current level started (results: Next Toy ring progress) */
  private lifetimeAtStart = 0;
  private demoing: string | null = null;

  /**
   * "How do I get new stuff?" (§9.1): the Next Toy badge, the padlock rings on locked weapons and the next locked
   * catastrophe silhouette all follow the lifetime score.
   */
  private refreshProgress(): void {
    const unlocked = this.unlockedSet;
    const life = this.save.lifetimeScore;
    for (const f of FAMILY_ORDER) {
      const w = bestWeapon(f, unlocked);
      this.barState.tiers[f] = w?.tier ?? 0;
      this.barState.names[f] = w?.name ?? null;
      const first = Object.values(WEAPONS).find((x) => x.family === f && x.tier === 1);
      this.barState.lockProgress[f] = w ? 1 : progressTo(first?.unlockAt ?? 0, life);
    }
    this.hud.setNextToy(life);
    const nextCat = CATASTROPHE_LIST.find((c) => !unlocked.has(c.id)) ?? null;
    this.hud.tray.setNextLocked(nextCat?.id ?? null, nextCat ? progressTo(nextCat.unlockAt, life) : 0);
  }

  /** Hovering a catastrophe button: the ghost hand shows dragging it onto the city (unless a demo already runs). */
  private catastropheDemo(id: string, on: boolean): void {
    if (on) {
      if (this.dragDemo || this.placing) return;
      this.demoing = id;
      this.hud.ghostHand(
        () => this.hud.tray.rect(id),
        () => {
          const p = this.project(this.rig.target.x, 0, this.rig.target.z);
          return { x: p.x, y: p.y };
        },
      );
    } else if (this.demoing === id) {
      this.demoing = null;
      if (!this.dragDemo) this.hud.ghostHand(null, null);
    }
  }

  private selectFamily(f: Family): void {
    const lvl = this.level;
    if (!lvl) return;
    if (!bestWeapon(f, this.unlockedSet)) return;
    lvl.selectedFamily = f;
    this.refreshWeapon();
    this.bus.emit('weaponSelected', { family: f });
    if (!this.save.tutorial.seenFamilies.includes(f)) {
      this.save.tutorial.seenFamilies.push(f);
      this.store.save();
    }
    if (this.newFamilyHint === f) {
      this.newFamilyHint = null;
      this.hud.pointArrowAt(null);
    }
  }

  // ------------------------------------------------------------------ catastrophes

  private chargeOf(id: string): number {
    return this.level?.catastropheCharge[id] ?? 0;
  }

  private beginPlacing(id: CatastropheId, mode: 'drag' | 'click'): boolean {
    if ((this.state !== 'playing' && this.state !== 'bonus') || this.catastrophes.active || this.chargeOf(id) < 1) {
      this.hud.tray.pulse(id);
      this.sfx.boing();
      return false;
    }
    this.placing = id;
    this.placingMode = mode;
    this.dragHeading = null;
    this.hasGround = false;
    this.firing = false;
    return true;
  }

  private toggleArm(id: CatastropheId): void {
    if (this.placing === id) {
      this.cancelPlacing();
      return;
    }
    this.beginPlacing(id, 'click');
  }

  private cancelPlacing(): void {
    this.placing = null;
    this.placingMode = null;
    this.ghost.hide();
  }

  private dropPlacing(x: number, y: number, onTray: boolean): void {
    if (!this.placing) return;
    if (onTray) {
      this.cancelPlacing();
      return;
    }
    this.setPointer(x, y);
    this.tryLaunch();
  }

  private tryLaunch(): void {
    const id = this.placing;
    if (!id) return;
    this.updateAim();
    if (!this.hasGround) {
      this.cancelPlacing();
      return;
    }
    this.catastrophes.place(id, this.ground.x, this.ground.z, this.dragHeading, this.placement);
    if (!this.placement.ok) {
      this.sfx.boing();
      this.cancelPlacing();
      return;
    }
    this.level!.catastropheCharge[id] = 0;
    this.level!.readySince[id] = 0;
    this.catastrophes.start(id, this.placement);
    this.cancelPlacing();
    if (!this.save.tutorial.firstDrag) {
      this.save.tutorial.firstDrag = true;
      this.store.save();
    }
    this.dragDemo = false;
    this.hud.ghostHand(null, null);
  }

  // ------------------------------------------------------------------ events (UI + save listen)

  private wireGameEvents(): void {
    const bus = this.bus;
    // a damage stage: a small "+" pop as a reward beat (no meter credit, §5.3)
    bus.on('objectStage', (e) => {
      if (this.level && (this.state === 'playing' || this.state === 'bonus')) this.hud.pop(e.at.x, e.at.y + 1, e.at.z, '+'.repeat(Math.min(3, e.stage)));
    });
    bus.on('objectBroken', (e) => {
      const lvl = this.level;
      if (!lvl || e.points <= 0) return;
      const mult = comboMultiplier(e.chain);
      this.hud.pop(e.at.x, e.at.y + 1, e.at.z, `+${e.points.toLocaleString('en-US')}`, mult >= 3 || e.points >= 1000);
      if (mult > 1) this.hud.showCombo(mult);
      this.hud.setScore(lvl.score);
      const prev = this.save.lifetimeScore;
      this.save.lifetimeScore += e.points;
      this.bus.emit('scoreChanged', { score: lvl.score, lifetime: this.save.lifetimeScore });
      this.checkUnlocks(prev, this.save.lifetimeScore);
      this.refreshProgress();
      if (lvl.breaks <= METER_TRAIL_BREAKS && e.meter > 0) this.hud.meterTrail(e.at.x, e.at.y, e.at.z);
      // tutorial beats
      const tut = this.save.tutorial;
      if (!tut.firstBreak) {
        tut.firstBreak = true;
        this.voice.say('Wow!');
        this.fx.confettiBurst(e.at.x, e.at.y + 2, e.at.z, 80, 1.8);
        this.hud.pointArrowAt(null);
        this.hud.ghostHand(null, null);
        this.tutorialArrow = null;
        setTimeout(() => {
          this.hud.minimal(false);
          this.hud.meter.goalCue();
        }, 900);
        this.store.save();
      } else if (!tut.meterExplained && lvl.breaks >= 3) {
        tut.meterExplained = true;
        this.hud.meter.pulse();
        this.fx.sparkle(e.at.x, e.at.y + 1, e.at.z, 14, '#FFD23F', 1, 0.7);
        this.store.save();
      }
      if (lvl.meter >= lvl.goal && !lvl.meterFull && this.state === 'playing') this.onMeterFull();
    });
    bus.on('mismatch', (e) => {
      this.hud.bubble(e.at.x, e.at.y + 1.5, e.at.z, FAMILY_ICON[e.correct]!);
      this.hud.weapons.pulse(e.correct);
      if (!this.save.tutorial.firstMismatch) {
        this.save.tutorial.firstMismatch = true;
        this.voice.say(FAMILY_VOICE[e.correct]);
        this.store.save();
      }
    });
    bus.on('locked', (e) => {
      this.hud.bubble(e.at.x, e.at.y + 1.5, e.at.z, 'lock');
      if (!this.save.tutorial.firstLock) {
        this.save.tutorial.firstLock = true;
        this.voice.say('Later!');
        this.store.save();
      }
    });
    bus.on('protectedHit', (e) => this.hud.bubble(e.at.x, e.at.y + 1.5, e.at.z, 'shield'));
    bus.on('shake', ({ strength }) => this.rig.addShake(strength));
    bus.on('catastropheStarted', ({ at }) => this.rig.setFollow({ x: at.x, z: at.z }));
    bus.on('catastropheEnded', () => this.rig.setFollow(null));
  }

  private checkUnlocks(prev: number, next: number): void {
    const lvl = this.level;
    const fresh = unlocksBetween(prev, next).filter((u) => !this.save.unlocked.includes(u.id));
    if (!fresh.length) return;
    for (const u of fresh) {
      this.save.unlocked.push(u.id);
      lvl?.unlockedDuringLevel.push(u.id);
      if (u.type === 'catastrophe' && lvl) lvl.catastropheCharge[u.id] = 1; // first use is instant
    }
    this.store.save();
    // banner + 1 s slow-mo for the first one; the rest pop in quietly
    const u = fresh[0]!;
    const ic = u.type === 'weapon' ? FAMILY_ICON[WEAPONS[u.id as WeaponId].family]! : u.type === 'catastrophe' ? CATASTROPHE_ICON[u.id]! : 'sparkle';
    this.hud.banner(ic);
    this.sfx.jingle('unlock');
    this.voice.say(u.voice);
    this.slowmoT = UNLOCK_SLOWMO_S;
    this.loop.timeScale = UNLOCK_SLOWMO_SCALE;
    const unlocked = this.unlockedSet;
    this.hud.tray.setUnlocked(unlockedCatastrophes(unlocked).map((c) => c.id));
    for (const f of fresh) {
      if (f.type === 'weapon') {
        const fam = WEAPONS[f.id as WeaponId].family;
        this.hud.weapons.popIn(fam);
        this.hud.weapons.pulse(fam);
        if (WEAPONS[f.id as WeaponId].tier === 1) {
          this.newFamilyHint = fam;
          this.newFamilyT = 0;
        }
      }
      if (f.type === 'catastrophe') this.hud.tray.pulse(f.id);
    }
    this.refreshWeapon();
  }

  // ------------------------------------------------------------------ input

  private wireInput(): void {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerenter', () => (this.overCanvas = true));
    c.addEventListener('pointerleave', () => {
      this.overCanvas = false;
      this.firing = false;
    });
    c.addEventListener('pointerdown', (e) => {
      this.gesture();
      this.setPointer(e.clientX, e.clientY);
      this.overCanvas = true;
      if (e.button === 0) {
        if (this.placing && this.placingMode === 'click') {
          this.tryLaunch();
          return;
        }
        if (this.state === 'playing' || this.state === 'bonus') this.firing = true;
      } else if (e.button === 1 || e.button === 2) {
        this.dragButton = e.button;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        c.setPointerCapture(e.pointerId);
        e.preventDefault();
      }
    });
    window.addEventListener('pointermove', (e) => {
      this.setPointer(e.clientX, e.clientY);
      if (this.dragButton >= 0) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.rig.orbitDrag(dx, dy);
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.button === 0) this.firing = false;
      if (e.button === this.dragButton) {
        this.dragButton = -1;
        if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId);
      }
    });
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.setPointer(e.clientX, e.clientY);
        this.updateAim();
        this.rig.zoomAt(e.deltaY * (e.deltaMode === 1 ? 30 : 1), this.hasGround ? this.ground : null);
      },
      { passive: false },
    );
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.key === '1') this.selectFamily('laser');
      else if (e.key === '2') this.selectFamily('rail');
      else if (e.key === '3') this.selectFamily('rocket');
      else if (e.key === 'Escape') {
        if (this.placing) this.cancelPlacing();
        else if (this.state === 'playing' || this.state === 'bonus') this.pause();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.store.flush();
        this.pause();
        this.audio.suspend();
      } else this.audio.resume();
    });
    window.addEventListener('pagehide', () => this.store.flush());
  }

  private setPointer(x: number, y: number): void {
    this.mouseX = x;
    this.mouseY = y;
    const r = this.canvas.getBoundingClientRect();
    this.ndcX = ((x - r.left) / Math.max(1, r.width)) * 2 - 1;
    this.ndcY = -((y - r.top) / Math.max(1, r.height)) * 2 + 1;
    this.cursor.move(x, y);
  }

  private updateAim(): void {
    this.weapons.aim(this.ndcX, this.ndcY);
    this.hasGround = this.weapons.groundPoint(this.ground) !== null;
  }

  private project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    const v = this.v.set(x, y, z).project(this.rig.camera);
    const w = this.canvas.clientWidth;
    const hh = this.canvas.clientHeight;
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * hh, visible: v.z < 1 && v.z > -1 };
  }

  // ------------------------------------------------------------------ per-frame

  private fixed(): void {
    if (this.state === 'paused') return;
    this.physics.step();
    this.physics.drainForces((id, force) => this.damage.crush(id, force));
  }

  private frame(dt: number, realDt: number): void {
    const st = this.state;
    const active = st === 'playing' || st === 'bonus';
    if (this.slowmoT > 0) {
      this.slowmoT -= realDt;
      if (this.slowmoT <= 0) this.loop.timeScale = 1;
    }
    if (st === 'paused') {
      this.renderer.render(this.rig.camera);
      return;
    }
    // 1. input → aim
    this.updateAim();
    if (this.flags.stress && active) this.stressBot(dt);
    // 2. camera
    if (st === 'menu' || st === 'levelMap' || st === 'results') {
      this.menuSpin += realDt;
      this.rig.orbitDrag(realDt * 6, 0);
    }
    this.rig.update(realDt);
    // 3. weapons / catastrophes
    const lvl = this.level;
    if (active && lvl) {
      lvl.elapsed += dt;
      const canFire = this.overCanvas && !this.placing && !this.rig.inIntro;
      this.weapons.update(dt, this.firing, canFire);
      this.updateCharges(dt);
      if (st === 'bonus') {
        lvl.bonusRemaining -= dt;
        this.hud.meter.bonus(Math.max(0, lvl.bonusRemaining / BONUS_TIME_S));
        if (lvl.bonusRemaining <= 0) this.finishBonus();
      }
      this.autosaveT += realDt;
      if (this.autosaveT >= AUTOSAVE_INTERVAL_S) {
        this.autosaveT = 0;
        this.store.save();
      }
      if (this.rig.inIntro === false) this.hud.setMode(st === 'bonus' ? 'bonus' : 'play');
    } else {
      this.weapons.update(dt, false, false);
    }
    this.catastrophes.update(dt, this.hasGround ? this.ground : null);
    if (this.catastrophes.active) this.rig.setFollow({ x: this.catastrophes.focus.x, z: this.catastrophes.focus.z });
    // 4. traffic and trains
    this.traffic.update(dt);
    this.trains.update(dt);
    // 7. damage
    this.damage.flush();
    this.damage.update(dt);
    // 8. debris and object visuals
    this.debris.update(dt);
    this.scene.update(dt);
    // 9. effects
    this.fx.update(dt);
    this.ghost.update(realDt);
    this.renderer.updateClouds(dt);
    if (st === 'rescue') {
      this.rescue.update(dt);
      this.rescueT += realDt;
      if (this.flags.debug || this.flags.stress) {
        let n = 0;
        this.rescue.forEachGroundCrew((x, z) => {
          n += this.traffic.carsNear(x, z, RESCUE_OVERLAP_CHECK_M);
        });
        this.rescueOverlap = Math.max(this.rescueOverlap, n);
      }
      if (this.rescueT > RESCUE_SKIP_AFTER_S && this.rescue.running) this.hud.showSkip(true);
    }
    if (this.garageActors.length) {
      this.garageT += realDt;
      const c = this.layout ? { x: (this.layout.bounds.x0 + this.layout.bounds.x1) / 2, z: (this.layout.bounds.z0 + this.layout.bounds.z1) / 2 } : { x: 0, z: 0 };
      this.garageActors.forEach((a, i) => {
        const ang = (i / this.garageActors.length) * Math.PI * 2 + this.garageT * 0.4;
        a.pos.x = c.x + Math.sin(ang) * 9;
        a.pos.z = c.z + Math.cos(ang) * 9;
        a.rotY = ang + Math.PI / 2;
        a.sync();
      });
    }
    // 10. hints + cursor + placement ghost
    if (active && lvl) {
      this.updateCursor();
      this.updatePlacementGhost();
      this.updateHints(realDt);
    }
    // 11. HUD
    if (lvl && (active || st === 'rescue')) {
      this.hud.meter.set(lvl.meterFraction, lvl.meterFull);
      this.barState.selected = lvl.selectedFamily;
      this.hud.weapons.update(this.barState);
      this.hud.tray.update(realDt, lvl.catastropheCharge, this.placing, this.catastrophes.active, this.hardWiggle);
      this.hud.update(realDt);
    }
    // 12. render
    this.renderer.render(this.rig.camera);
    // 13. perf
    this.perf.sample(this.loop.lastFrameMs, realDt);
  }

  private updateCharges(dt: number): void {
    const lvl = this.level!;
    const boost = lvl.elapsed > SLOW_LEVEL_BOOST_S ? SLOW_LEVEL_RECHARGE_FACTOR : 1;
    for (const c of unlockedCatastrophes(this.unlockedSet)) {
      const prev = lvl.catastropheCharge[c.id] ?? 0;
      if (this.catastrophes.activeId === c.id) continue;
      const nextCharge = Math.min(1, prev + (dt / c.rechargeS) * boost);
      lvl.catastropheCharge[c.id] = nextCharge;
      if (nextCharge >= 1 && !this.catastrophes.active) {
        if (prev < 1) this.bus.emit('catastropheReady', { id: c.id });
        lvl.readySince[c.id] = (lvl.readySince[c.id] ?? 0) + dt;
      } else lvl.readySince[c.id] = 0;
    }
  }

  private updateCursor(): void {
    const lvl = this.level!;
    const w = this.weapons.weapon;
    const hit = this.weapons.hover;
    const obj = hit && hit.objectId >= 0 ? this.scene.objects[hit.objectId] : undefined;
    let state: CursorState | 'placing' = 'none';
    let correct: Family | null = null;
    if (this.placing) state = 'placing';
    else if (obj && w) {
      state = cursorStateFor(lvl.selectedFamily, w.power, obj);
      if (state === 'swap') correct = familyBeating(obj.material);
      // first hover over a padlock / wrong weapon: a little hint
      if (state === 'locked' && !this.firstLockHover && !this.save.tutorial.firstLock) {
        this.firstLockHover = true;
        const c = obj.center(this.v);
        this.hud.bubble(c.x, c.y + obj.height * 0.6, c.z, 'lock');
      }
      if (state === 'swap' && correct && !this.firstMismatchHover && !this.save.tutorial.firstMismatch) {
        this.firstMismatchHover = true;
        this.hud.weapons.pulse(correct);
      }
    }
    this.cursor.set(state, lvl.selectedFamily, correct);
    const target = obj && obj.targetable && obj.material !== 'scenery' && !this.placing ? obj : null;
    if (target !== this.hovered) {
      this.scene.setHighlight(target, this.hovered);
      this.hovered = target;
    }
  }

  private updatePlacementGhost(): void {
    const id = this.placing;
    if (!id || !this.hasGround) {
      this.ghost.hide();
      return;
    }
    // drag direction sets the dino's heading
    const dx = this.ground.x - this.dragPrev.x;
    const dz = this.ground.z - this.dragPrev.z;
    if (Math.hypot(dx, dz) > 0.6) {
      if (this.placingMode === 'drag' && this.dragPrev.lengthSq() > 0) this.dragHeading = Math.atan2(dx, dz);
      this.dragPrev.copy(this.ground);
    }
    const def = CATASTROPHES[id];
    this.catastrophes.place(id, this.ground.x, this.ground.z, this.dragHeading, this.placement);
    this.ghost.show(this.placement.x, this.placement.y, this.placement.z, def.ghostRadius, this.placement.ok, def.color, def.placement === 'ground-heading' ? this.placement.heading : null);
  }

  private hintTarget(preferBig: boolean): CityObject | null {
    const cands: HintCandidate[] = [];
    const t = this.rig.target;
    for (const o of this.scene.objects) {
      if (!o.targetable || o.moving || o.material === 'scenery' || o.material === 'protected') continue;
      // L1 tutorial arrow: a basic toy or wooden thing, medium or bigger
      if (preferBig && ((o.material !== 'wood' && o.material !== 'basic') || o.size === 'tiny' || o.size === 'small')) continue;
      cands.push({ id: o.id, material: o.material, minPower: o.minPower, broken: !o.alive, dist2: (o.pos.x - t.x) ** 2 + (o.pos.z - t.z) ** 2, maxHp: o.maxHp });
    }
    const pick = pickHintTarget(cands, this.unlockedSet, preferBig, this.level?.selectedFamily);
    return pick ? (this.scene.objects[pick.id] ?? null) : null;
  }

  private updateHints(dt: number): void {
    const lvl = this.level!;
    // L1 onboarding: keep the arrow on its house; the hand bounces toward it
    if (this.tutorialArrow) {
      const t = this.tutorialArrow;
      if (!t.targetable) {
        this.tutorialArrow = this.hintTarget(true);
        if (this.tutorialArrow) this.hud.pointArrowAt({ x: this.tutorialArrow.pos.x, y: this.tutorialArrow.height + 1, z: this.tutorialArrow.pos.z });
      }
      return;
    }
    // new family: pulse its button and point at a matching target for a few seconds
    if (this.newFamilyHint) {
      this.newFamilyT += dt;
      this.hintPulseT -= dt;
      if (this.hintPulseT <= 0) {
        this.hintPulseT = 1.5;
        this.hud.weapons.pulse(this.newFamilyHint);
        const fam = this.newFamilyHint;
        const target = this.scene.objects.find((o) => o.targetable && !o.moving && o.material === FAMILY_BEATS[fam] && o.minPower <= (bestWeapon(fam, this.unlockedSet)?.power ?? 0));
        if (target && this.newFamilyT < 8) this.hud.pointArrowAt({ x: target.pos.x, y: target.height + 1, z: target.pos.z });
        else this.hud.pointArrowAt(null);
      }
      if (this.newFamilyT > 12) {
        this.newFamilyHint = null;
        this.hud.pointArrowAt(null);
      }
      return;
    }
    // first catastrophe: ghost hand drags from the button to the city
    if (!this.save.tutorial.firstDrag && !this.catastrophes.active && this.chargeOf('cat_ufo') >= 1 && this.unlockedSet.has('cat_ufo')) {
      if (!this.dragDemo) {
        this.dragDemo = true;
        this.voice.say('Drag it!');
        this.hud.ghostHand(
          () => this.hud.tray.rect('cat_ufo'),
          () => {
            const p = this.project(this.rig.target.x, 0, this.rig.target.z);
            return { x: p.x, y: p.y };
          },
        );
      }
    } else if (this.dragDemo) {
      this.dragDemo = false;
      this.hud.ghostHand(null, null);
    }
    // idle helper, twice a second
    this.hintT -= dt;
    if (this.hintT > 0) return;
    this.hintT = 0.5;
    const ready = Object.entries(lvl.readySince).map(([id, readyForS]) => ({ id, readyForS }));
    const idle = lvl.elapsed - lvl.lastSuccessAt;
    const d = decideHint({ idleS: idle, readyCatastrophes: ready, candidates: [], unlocked: this.unlockedSet });
    this.hardWiggle = d.catastropheId;
    if (idle >= 10) {
      const t = this.hintTarget(false);
      if (t) {
        this.hud.pointArrowAt({ x: t.pos.x, y: t.height + 1, z: t.pos.z });
        // basic toys break with any weapon: no button to pulse
        const fam = familyBeating(t.material);
        this.hintPulseT -= 0.5;
        if (fam && this.hintPulseT <= 0) {
          this.hintPulseT = 2;
          this.hud.weapons.pulse(fam);
        }
      }
    } else this.hud.pointArrowAt(null);
  }

  // ------------------------------------------------------------------ debug helpers

  /** ?stress: an auto-fire bot that cycles weapons and fires at random targets. */
  private stressBot(dt: number): void {
    this.stressT -= dt;
    if (this.stressT > 0 || !this.level) return;
    this.stressT = 0.08;
    const alive = this.scene.objects.filter((o) => o.targetable && o.material !== 'scenery' && o.material !== 'protected');
    const o = alive[Math.floor(Math.random() * alive.length)];
    if (!o) return;
    const fam = familyBeating(o.material) ?? this.level.selectedFamily;
    if (fam !== this.level.selectedFamily) this.selectFamily(fam);
    const c = o.center(this.v).project(this.rig.camera);
    this.ndcX = c.x;
    this.ndcY = c.y;
    this.overCanvas = true;
    this.firing = true;
    if (!this.catastrophes.active) {
      for (const cat of unlockedCatastrophes(this.unlockedSet)) {
        if (this.chargeOf(cat.id) >= 1 && Math.random() < 0.02) {
          this.catastrophes.place(cat.id, o.pos.x, o.pos.z, null, this.placement);
          if (this.placement.ok) {
            this.level.catastropheCharge[cat.id] = 0;
            this.catastrophes.start(cat.id, this.placement);
          }
          break;
        }
      }
    }
  }

  /** Debug panel: add score (counts toward unlocks; may fill the meter). */
  debugAddScore(n: number): void {
    const lvl = this.level;
    if (lvl) {
      lvl.score += n;
      lvl.meter += n;
      this.hud.setScore(lvl.score);
      if (lvl.meter >= lvl.goal && this.state === 'playing') this.onMeterFull();
    }
    const prev = this.save.lifetimeScore;
    this.save.lifetimeScore += n;
    this.checkUnlocks(prev, this.save.lifetimeScore);
  }

  debugUnlockAll(): void {
    this.debugAddScore(Math.max(0, 100000 - this.save.lifetimeScore));
    for (const id of LEVEL_IDS) this.save.levels[id].unlocked = true;
  }

  debugJump(id: LevelId): void {
    this.save.levels[id].unlocked = true;
    this.startLevel(id);
  }

  get debugInfo(): Record<string, string | number> {
    return {
      state: this.state,
      fps: Math.round(1000 / Math.max(1, this.perf.averageMs)),
      frameMs: this.perf.averageMs.toFixed(1),
      quality: this.renderer.quality,
      bodies: this.physics.bodyCount,
      debris: this.debris.active.length,
      rubble: this.debris.rubble.length,
      particles: this.fx.particleCount,
      drawCalls: this.renderer.drawCalls,
      triangles: this.renderer.triangles,
      instances: this.renderer.batches.liveCount,
      objects: this.scene.objects.filter((o) => o.alive).length,
      cars: this.traffic.carCount,
      rescueOverlap: this.rescueOverlap,
      score: this.level?.score ?? 0,
      lifetime: this.save.lifetimeScore,
      hover: this.hovered ? `${this.hovered.archetype} (${this.hovered.material})` : '-',
      hoverHp: this.hovered ? `hp ${Math.ceil(this.hovered.hp)}/${this.hovered.maxHp} stage ${this.hovered.stage}/${this.hovered.stages}` : '-',
      renderer: this.renderer.rendererString,
    };
  }
}
