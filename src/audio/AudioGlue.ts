// Audio only listens to the event bus (§11.4).
import type { EventBus } from '../core/events';
import { FAMILY_VOICE } from '../data/materials';
import type { AudioEngine } from './AudioEngine';
import type { Sfx } from './sfx';
import type { Voice } from './voice';

export function wireAudio(bus: EventBus, a: AudioEngine, sfx: Sfx, voice: Voice): void {
  bus.on('weaponFired', ({ family, tier }) => {
    if (family === 'laser') sfx.laserPew(tier);
    else if (family === 'rail') sfx.boltZip(tier);
    else sfx.rocketWhoosh();
  });
  bus.on('objectHit', ({ outcome, material, family }) => {
    if (outcome !== 'damaged') return;
    if (material === 'basic') sfx.plasticBonk();
    else if (family === 'laser' && material === 'wood') sfx.sizzle();
  });
  bus.on('objectStage', ({ stage }) => sfx.stageClunk(stage));
  bus.on('objectBroken', ({ material, size, family, chain }) => {
    const big = size === 'large' || size === 'huge' || size === 'mega';
    if (material === 'basic') sfx.plasticPop(big);
    else if (material === 'glass') sfx.shatter(big);
    else if (material === 'metal') sfx.crumple();
    else if (family === 'laser') sfx.toastPop();
    else sfx.toastPop();
    if (chain >= 2) sfx.comboDing(chain);
  });
  bus.on('mismatch', ({ correct, repeat }) => {
    sfx.boing();
    if (repeat >= 2) voice.say(FAMILY_VOICE[correct]);
  });
  bus.on('locked', () => sfx.clunk());
  bus.on('protectedHit', () => sfx.protectedDing());
  bus.on('rocketBoom', ({ tier }) => sfx.rocketBoom(tier));
  bus.on('meterFull', () => {
    sfx.jingle('meterFull');
    a.duck(0.3, 1.2);
    voice.say('Super!');
  });
  bus.on('stomp', ({ big }) => sfx.stomp(big));
  bus.on('trainHorn', () => sfx.trainHorn());
  bus.on('crossingBell', ({ on }) => {
    if (on) sfx.crossingBell();
  });
  bus.on('catastropheStarted', ({ id }) => {
    a.duck(0.4, 0.8);
    if (id === 'cat_dino') sfx.dinoRoar();
    else if (id === 'cat_meteor') sfx.meteorWhistle();
  });
  bus.on('rescueStarted', () => {
    voice.say('Here they come!');
  });
  bus.on('rebuildBloop', ({ step }) => {
    if (step === 99) sfx.jingle('small');
    else sfx.bloop(step);
  });
  bus.on('levelStarted', () => {
    sfx.jingle('levelStart');
    voice.say('Boom time!');
  });
  bus.on('uiClick', () => sfx.uiClick());
  bus.on('sound', ({ name }) => {
    switch (name) {
      case 'ufoWoo': sfx.ufoWoo(); break;
      case 'tractor': sfx.tractorHum(); break;
      case 'roar': sfx.dinoRoar(); break;
      case 'whistle': sfx.meteorWhistle(); break;
      case 'transform': sfx.robotTransform(); break;
      case 'chug': sfx.chug(); break;
      case 'carBeep': sfx.carBeep(); break;
      case 'fireSiren': sfx.fireSiren(); break;
      case 'policeSiren': sfx.policeSiren(); break;
      case 'whoosh': sfx.rocketWhoosh(); break;
      case 'goodAsNew': sfx.jingle('complete'); voice.say('Good as new!'); break;
      default: break;
    }
  });
}
