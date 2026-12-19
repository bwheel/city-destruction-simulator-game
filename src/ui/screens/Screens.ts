// Menu screens (§9.3): main menu, level map, pause, results, unlock card, toy box, garage, settings, parent gate.
import { COSMETICS, type CosmeticSlot } from '../../data/cosmetics';
import { LEVELS, type LevelId } from '../../data/levels';
import { RESCUE_VEHICLES } from '../../data/rescue';
import { GAME_VERSION, PLAYER_LABEL, RESULTS_RING_STEP_S } from '../../data/tuning';
import { unlockDef } from '../../data/unlocks';
import { WEAPONS, type WeaponId } from '../../data/weapons';
import type { LevelSummary } from '../../game/LevelRuntime';
import type { SaveDataV1 } from '../../save/schema';
import { LOCKED_ISLAND_VOICE } from '../../data/uiExplain';
import { unlockSteps } from '../../logic/progression';
import { attachExplain, button, fmt, h, ico, restartAnim, uiSound } from '../dom';
import { progressRing } from '../ProgressRing';
import { LEVEL_ICON, icon, unlockIcon } from '../icons';

export interface ScreenHost {
  root: HTMLElement;
  save: SaveDataV1;
  sfx: {
    jingle(k: 'unlock' | 'complete' | 'meterFull' | 'levelStart' | 'card' | 'small'): void;
    drumroll(d?: number): void;
    ding(chain: number): void;
    siren(kind: string): void;
  };
  voice(text: string): void;
}

function screen(host: ScreenHost, cls = ''): HTMLDivElement {
  const s = h('div', `screen ${cls}`.trim());
  host.root.appendChild(s);
  return s;
}

const LETTER_COLORS = ['#E63946', '#FF8C1A', '#FFD23F', '#4ADE80', '#60A5FA', '#A78BFA', '#FF5DA2'];

export function mainMenu(host: ScreenHost, cb: { play(): void; map(): void; toybox(): void; garage(): void; settings(): void }): HTMLDivElement {
  const s = screen(host, 'main-menu');
  const logo = h('div', 'logo');
  let k = 0;
  for (const word of ['TOY', 'CITY', 'KABOOM!']) {
    const w = h('div', 'word');
    for (const ch of word) {
      const span = h('span', '', ch);
      span.style.background = LETTER_COLORS[k % LETTER_COLORS.length]!;
      span.style.animationDelay = `${(k % 5) * 0.15}s`;
      k++;
      w.appendChild(span);
    }
    logo.appendChild(w);
  }
  s.appendChild(logo);
  s.appendChild(h('div', 'badge-p1', PLAYER_LABEL));
  const play = button('play', cb.play, 'huge green round', 'play', 'play');
  s.appendChild(play);
  const row = h('div', 'row');
  row.appendChild(button('map', cb.map, 'big yellow', 'level map', 'map'));
  row.appendChild(button('toybox', cb.toybox, 'big pink', 'toy box', 'toybox'));
  row.appendChild(button('garage', cb.garage, 'big red', 'garage', 'garage'));
  row.appendChild(button('gear', cb.settings, 'big blue', 'settings', 'settings'));
  s.appendChild(row);
  return s;
}

export function levelMap(host: ScreenHost, highlight: LevelId, cb: { pick(id: LevelId): void; back(): void }): HTMLDivElement {
  const s = screen(host, 'dim');
  const islands = h('div', 'islands');
  islands.appendChild(h('div', 'dots'));
  const train = h('div', 'trainicon', icon('train'));
  islands.appendChild(train);
  const els: HTMLDivElement[] = [];
  for (const [li, l] of LEVELS.entries()) {
    const prog = host.save.levels[l.id];
    const isl = h('div', `island ${prog.unlocked ? '' : 'locked'} ${l.id === highlight ? 'current' : ''}`);
    isl.appendChild(ico(LEVEL_ICON[l.icon] ?? 'star'));
    const stars = h('div', 'stars');
    for (let i = 1; i <= 3; i++) stars.appendChild(ico(prog.stars >= i ? 'star' : 'starEmpty', ''));
    isl.appendChild(stars);
    if (!prog.unlocked) {
      isl.appendChild(ico('lock', 'lockb'));
      // "finish that one first": a dotted arrow from the previous island and a checkered flag (§9.3)
      if (li > 0) {
        isl.appendChild(h('div', 'from-prev'));
        isl.appendChild(ico('flag', 'needflag'));
      }
      attachExplain(isl, () => ({ key: 'locked-island', icon: 'flag', anim: 'wave', voice: LOCKED_ISLAND_VOICE }));
    }
    isl.addEventListener('pointerenter', () => {
      uiSound.hover();
      moveTrain(isl);
    });
    isl.addEventListener('click', () => {
      if (!prog.unlocked) {
        restartAnim(isl, 'wiggle');
        host.voice('Later!');
        return;
      }
      uiSound.click();
      cb.pick(l.id);
    });
    islands.appendChild(isl);
    els.push(isl);
  }
  const moveTrain = (el: HTMLElement): void => {
    train.style.left = `${el.offsetLeft + el.offsetWidth / 2 - 32}px`;
  };
  s.appendChild(islands);
  s.appendChild(button('home', cb.back, 'big yellow', 'home', 'back'));
  requestAnimationFrame(() => {
    const cur = els[LEVELS.findIndex((l) => l.id === highlight)] ?? els[0];
    if (cur) moveTrain(cur);
  });
  return s;
}

export function pauseMenu(host: ScreenHost, cb: { resume(): void; restart(): void; map(): void; settings(): void }): HTMLDivElement {
  const s = screen(host, 'dim');
  const p = h('div', 'panel col');
  p.appendChild(button('play', cb.resume, 'huge green round', 'resume', 'resume'));
  const row = h('div', 'row');
  row.appendChild(button('restart', cb.restart, 'big yellow', 'restart', 'restart'));
  row.appendChild(button('map', cb.map, 'big blue', 'map', 'map'));
  row.appendChild(button('gear', cb.settings, 'big pink', 'settings', 'settings'));
  p.appendChild(row);
  s.appendChild(p);
  return s;
}

export function results(host: ScreenHost, sum: LevelSummary, cb: { next(): void; replay(): void; home(): void }): HTMLDivElement {
  const s = screen(host, 'dim results');
  const p = h('div', 'panel col');
  const scoreEl = h('div', 'scorebig', '0');
  const top = h('div', 'row');
  top.appendChild(ico('star', 'ico'));
  (top.lastChild as HTMLElement).style.cssText = 'width:80px;height:80px';
  top.appendChild(scoreEl);
  p.appendChild(top);
  const stars = h('div', 'stars');
  const starEls: HTMLDivElement[] = [];
  for (let i = 1; i <= 3; i++) {
    const st = h('div', sum.stars >= i ? '' : 'off', icon(sum.stars >= i ? 'star' : 'starEmpty'));
    stars.appendChild(st);
    starEls.push(st);
  }
  p.appendChild(stars);
  const crown = h('div', 'crownb', icon('crown'));
  crown.style.display = 'none';
  // the crown (new best) and the Next Toy ring share one row so the panel stays short
  const mid = h('div', 'row mid');
  mid.appendChild(crown);
  p.appendChild(mid);
  // Next Toy ring (§9.3): fills with the points just earned; bursts into the unlock when it crosses a threshold
  const steps = unlockSteps(sum.lifetimeBefore, sum.lifetimeAfter);
  const toy = h('div', 'nexttoy big');
  const toyRing = progressRing('ring', '#FF5DA2');
  const toyIcon = h('div', 'silhouette', icon(unlockIcon(steps[0]?.id ?? 'gift')));
  toy.appendChild(toyRing.el);
  toy.appendChild(toyIcon);
  toy.appendChild(h('div', 'giftbadge', icon('gift')));
  toyRing.set(steps[0]?.from ?? 1);
  if (steps.length) mid.appendChild(toy);
  const rewards = [...sum.unlocks];
  if (sum.rescueReward) rewards.push(sum.rescueReward);
  const cards = h('div', 'cards');
  const cardEls: HTMLDivElement[] = [];
  for (const r of rewards.slice(0, 8)) {
    const c = h('div', 'card');
    c.appendChild(h('div', 'back'));
    const front = h('div', 'front', icon(unlockIcon(r)));
    // tier-up: the weapon grows and gains a power star ("your weapon got stronger")
    const w = WEAPONS[r as WeaponId];
    if (w && w.tier > 1) {
      front.classList.add('tierup');
      const pips = h('div', 'pips');
      pips.innerHTML = Array.from({ length: w.tier }, () => `<i>${icon('star')}</i>`).join('');
      front.appendChild(pips);
    }
    c.appendChild(front);
    c.addEventListener('click', () => {
      if (!c.classList.contains('flipped')) {
        c.classList.add('flipped');
        host.sfx.jingle('card');
      }
    });
    cards.appendChild(c);
    cardEls.push(c);
  }
  if (rewards.length) p.appendChild(cards);
  const row = h('div', 'row');
  if (sum.nextLevel) {
    const next = button('next', cb.next, 'big green', 'next', 'next');
    row.appendChild(next);
  }
  row.appendChild(button('restart', cb.replay, 'big yellow', 'replay', 'restart'));
  row.appendChild(button('home', cb.home, 'big blue', 'home', 'back'));
  p.appendChild(row);
  s.appendChild(p);

  // score count-up, then stars with dings, then flip the reward cards one by one
  const start = performance.now();
  const dur = 1400;
  const tick = (): void => {
    if (!s.isConnected) return;
    const k = Math.min(1, (performance.now() - start) / dur);
    scoreEl.textContent = fmt(sum.score * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(tick);
    else {
      starEls.forEach((st, i) => {
        if (sum.stars > i) {
          setTimeout(() => {
            st.classList.add('on');
            host.sfx.ding(4 + i * 4);
          }, 250 + i * 420);
        }
      });
      const after = 250 + sum.stars * 420 + 200;
      if (sum.newBest) {
        setTimeout(() => {
          crown.style.display = '';
          host.sfx.jingle('small');
        }, after);
      }
      cardEls.forEach((c, i) => setTimeout(() => c.click(), after + 500 + i * 650));
      setTimeout(() => playRing(0), after + 200);
    }
  };
  const playRing = (i: number): void => {
    const st = steps[i];
    if (!st || !s.isConnected) return;
    toyIcon.innerHTML = icon(unlockIcon(st.id));
    toy.classList.remove('got');
    const t0 = performance.now();
    const dur = RESULTS_RING_STEP_S * 1000 * Math.max(0.3, st.to - st.from);
    const anim = (): void => {
      if (!s.isConnected) return;
      const k = Math.min(1, (performance.now() - t0) / dur);
      toyRing.set(st.from + (st.to - st.from) * k);
      if (k < 1) requestAnimationFrame(anim);
      else if (st.reached) {
        restartAnim(toy, 'got');
        host.sfx.jingle('small');
        setTimeout(() => {
          toyRing.set(0);
          playRing(i + 1);
        }, 1100);
      }
    };
    requestAnimationFrame(anim);
  };
  requestAnimationFrame(tick);
  return s;
}

/** Full-screen unlock celebration (drumroll, spinning item, fanfare, voice). */
export function unlockCard(host: ScreenHost, id: string, done: () => void): HTMLDivElement {
  const s = screen(host, 'dim unlock-card');
  const p = h('div', 'panel col');
  const ped = h('div', 'pedestal');
  ped.style.position = 'relative';
  ped.appendChild(h('div', 'item', icon(unlockIcon(id))));
  for (let i = 0; i < 6; i++) {
    const sp = h('div', 'sp', icon('sparkle'));
    const a = (i / 6) * Math.PI * 2;
    sp.style.left = `${118 + Math.cos(a) * 130}px`;
    sp.style.top = `${118 + Math.sin(a) * 130}px`;
    sp.style.animationDelay = `${i * 0.2}s`;
    ped.appendChild(sp);
  }
  p.appendChild(ped);
  const ok = button('thumbsUp', done, 'huge green round', 'ok');
  ok.style.visibility = 'hidden';
  p.appendChild(ok);
  s.appendChild(p);
  host.sfx.drumroll(0.8);
  setTimeout(() => {
    host.sfx.jingle('unlock');
    const v = unlockDef(id)?.voice;
    host.voice(v ?? 'Wow!');
    ok.style.visibility = '';
    restartAnim(ok, 'pop-in');
  }, 850);
  return s;
}

export function toyBox(host: ScreenHost, cb: { equip(slot: CosmeticSlot, value: string): void; back(): void }): HTMLDivElement {
  const s = screen(host, 'dim');
  const p = h('div', 'panel col');
  const rows: Array<{ slot: CosmeticSlot[]; label: string }> = [
    { slot: ['trainPaint'], label: 'train' },
    { slot: ['cursor'], label: 'crosshair' },
    { slot: ['rocketSkin', 'laserSkin'], label: 'sparkle' },
  ];
  const render = (): void => {
    p.innerHTML = '';
    for (const r of rows) {
      const row = h('div', 'row');
      row.appendChild(ico(r.label, 'rowlabel'));
      const tiles = h('div', 'tiles');
      for (const c of COSMETICS.filter((x) => r.slot.includes(x.slot))) {
        const unlocked = c.unlockId === null || host.save.unlocked.includes(c.unlockId);
        const equipped = (host.save.equipped as Record<string, string>)[c.slot] === c.value;
        const t = h('div', `tile ${unlocked ? '' : 'locked'} ${equipped ? 'equipped' : ''}`);
        if (c.slot === 'trainPaint') {
          const dot = h('div', 'swatchdot');
          dot.style.background = c.value === 'rainbow' ? 'conic-gradient(#E63946,#FF8C1A,#FFD23F,#4ADE80,#60A5FA,#A78BFA,#E63946)' : c.color;
          t.appendChild(dot);
        } else {
          const iconName =
            c.slot === 'cursor'
              ? ({ crosshair: 'crosshair', 'crane-hook': 'hook', ufo: 'ufo', 'dino-claw': 'claw' } as Record<string, string>)[c.value]!
              : c.value === 'dino'
                ? 'dino'
                : c.value === 'star'
                  ? 'sparkle'
                  : c.slot === 'rocketSkin'
                    ? 'rocket'
                    : 'laser';
          t.innerHTML = icon(iconName);
        }
        if (!unlocked) t.appendChild(ico('lock', 'lk'));
        t.addEventListener('pointerenter', () => uiSound.hover());
        t.addEventListener('click', () => {
          if (!unlocked) {
            restartAnim(t, 'wiggle');
            host.voice('Later!');
            return;
          }
          uiSound.click();
          cb.equip(c.slot, c.value);
          host.sfx.jingle('small');
          render();
        });
        tiles.appendChild(t);
      }
      row.appendChild(tiles);
      p.appendChild(row);
    }
    p.appendChild(button('home', cb.back, 'big yellow', 'back'));
  };
  render();
  s.appendChild(p);
  return s;
}

export function garage(host: ScreenHost, cb: { tap(id: string): void; back(): void }): HTMLDivElement {
  const s = screen(host, 'garage');
  s.style.justifyContent = 'flex-end';
  s.style.paddingBottom = '30px';
  const row = h('div', 'row');
  for (const v of RESCUE_VEHICLES) {
    const owned = host.save.rescueFleet.includes(v.id);
    const t = h('div', `tile ${owned ? '' : 'locked'}`, icon(unlockIcon(v.id)));
    if (!owned) t.appendChild(ico('lock', 'lk'));
    t.addEventListener('click', () => {
      if (!owned) {
        restartAnim(t, 'wiggle');
        return;
      }
      restartAnim(t, 'wiggle');
      cb.tap(v.id);
    });
    row.appendChild(t);
  }
  s.appendChild(row);
  s.appendChild(button('home', cb.back, 'big yellow', 'back'));
  return s;
}

export function settings(
  host: ScreenHost,
  cb: { change(): void; back(): void; grownups(): void; voiceAvailable: boolean },
): HTMLDivElement {
  const s = screen(host, 'dim settings');
  const p = h('div', 'panel col');
  const st = host.save.settings;
  const slider = (iconName: string, key: 'master' | 'music' | 'sfx'): HTMLElement => {
    const row = h('div', 'slider');
    row.appendChild(ico(iconName));
    const input = h('input');
    input.type = 'range';
    input.min = '0';
    input.max = '1';
    input.step = '0.05';
    input.value = String(st[key]);
    input.addEventListener('input', () => {
      st[key] = Number(input.value);
      cb.change();
    });
    row.appendChild(input);
    return row;
  };
  p.appendChild(slider('speaker', 'master'));
  p.appendChild(slider('music', 'music'));
  p.appendChild(slider('boom', 'sfx'));
  const toggles = h('div', 'row');
  const tog = (iconName: string, key: 'voice' | 'screenShake'): HTMLButtonElement => {
    const b = button(iconName, () => {
      st[key] = !st[key];
      b.classList.toggle('off', !st[key]);
      cb.change();
    }, 'toggle big', key);
    b.classList.toggle('off', !st[key]);
    return b;
  };
  const voiceBtn = tog('voice', 'voice');
  if (!cb.voiceAvailable) voiceBtn.title = 'no voices installed';
  toggles.appendChild(voiceBtn);
  toggles.appendChild(tog('shake', 'screenShake'));
  p.appendChild(toggles);
  const qual = h('div', 'row qual');
  const qBtns: Array<[string, 'low' | 'medium' | 'high' | 'auto']> = [['turtle', 'low'], ['rabbit', 'medium'], ['rocket', 'high'], ['auto', 'auto']];
  const qEls: HTMLButtonElement[] = [];
  for (const [ic, q] of qBtns) {
    const b = button(ic, () => {
      st.quality = q;
      qEls.forEach((e, i) => e.classList.toggle('on', qBtns[i]![1] === q));
      cb.change();
    }, '', q);
    b.classList.toggle('on', st.quality === q);
    qEls.push(b);
    qual.appendChild(b);
  }
  p.appendChild(qual);
  p.appendChild(button('home', cb.back, 'big yellow', 'back'));
  s.appendChild(p);
  const gu = h('div', 'grownups');
  gu.appendChild(ico('key'));
  gu.appendChild(h('span', '', 'Grown-ups'));
  gu.addEventListener('click', () => cb.grownups());
  s.appendChild(gu);
  return s;
}

/** Hold-to-confirm button: progress fills while held; releasing early resets it. */
function holdButton(label: string, seconds: number, onDone: () => void): HTMLButtonElement {
  const b = h('button', 'holdbtn');
  const prog = h('div', 'prog');
  b.appendChild(prog);
  b.appendChild(h('span', '', label));
  let start = 0;
  let raf = 0;
  const stop = (): void => {
    cancelAnimationFrame(raf);
    start = 0;
    prog.style.width = '0%';
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    start = performance.now();
    const tick = (): void => {
      if (!start) return;
      const k = (performance.now() - start) / (seconds * 1000);
      prog.style.width = `${Math.min(100, k * 100)}%`;
      if (k >= 1) {
        stop();
        onDone();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
  b.addEventListener('pointerup', stop);
  b.addEventListener('pointercancel', stop);
  b.addEventListener('pointerleave', stop);
  return b;
}

/** Parent gate: a multiplication question, then hold for 3 s. Inside: reset save (hold again) + version. */
export function parentGate(host: ScreenHost, cb: { reset(): void; back(): void }): HTMLDivElement {
  const s = screen(host, 'dim');
  const p = h('div', 'panel col gate');
  s.appendChild(p);
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 6 + Math.floor(Math.random() * 4);
  let typed = '';
  const stageQuestion = (): void => {
    p.innerHTML = '';
    p.appendChild(h('div', '', 'Grown-ups only'));
    p.appendChild(h('div', 'q', `${a} × ${b} = ?`));
    const ans = h('div', 'ans', '&nbsp;');
    p.appendChild(ans);
    const pad = h('div', 'numpad');
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓']) {
      const key = h('button', '', k);
      key.addEventListener('click', () => {
        if (k === '⌫') typed = typed.slice(0, -1);
        else if (k === '✓') {
          if (Number(typed) === a * b) stageHold();
          else {
            typed = '';
            restartAnim(ans, 'wiggle');
          }
        } else if (typed.length < 3) typed += k;
        ans.innerHTML = typed || '&nbsp;';
      });
      pad.appendChild(key);
    }
    p.appendChild(pad);
    p.appendChild(button('close', cb.back, 'small', 'back'));
  };
  const stageHold = (): void => {
    p.innerHTML = '';
    p.appendChild(h('div', '', 'Hold the red button for 3 seconds'));
    p.appendChild(holdButton('Hold', 3, stageInside));
    p.appendChild(button('close', cb.back, 'small', 'back'));
  };
  const stageInside = (): void => {
    p.innerHTML = '';
    p.appendChild(h('div', '', 'Grown-ups'));
    const row = h('div', 'row');
    row.appendChild(ico('trash', 'rowlabel'));
    row.appendChild(
      holdButton('Hold to reset save', 3, () => {
        cb.reset();
        p.innerHTML = '';
        p.appendChild(h('div', '', 'Save reset.'));
        p.appendChild(button('check', cb.back, 'big green', 'done'));
      }),
    );
    p.appendChild(row);
    p.appendChild(h('div', 'small-text', `Toy City Kaboom! v${GAME_VERSION} · lifetime ★ ${fmt(host.save.lifetimeScore)}`));
    p.appendChild(button('close', cb.back, 'small', 'back'));
  };
  stageQuestion();
  return s;
}
