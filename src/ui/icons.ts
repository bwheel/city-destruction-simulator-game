// Inline SVG icons generated in code (§9). Chunky shapes, thick outlines, no text needed.
import { CATASTROPHES } from '../data/catastrophes';
import { WEAPONS, type WeaponId } from '../data/weapons';

const INK = '#1E2A4A';
const S = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;

function svg(body: string, vb = '0 0 64 64'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" aria-hidden="true">${body}</svg>`;
}

const ICONS: Record<string, string> = {
  laser: svg(`<rect x="10" y="22" width="34" height="18" rx="8" fill="#FF8C1A" ${S}/><rect x="40" y="26" width="16" height="10" rx="4" fill="#FFD23F" ${S}/><path d="M18 40 l-4 14 h10 l4-14z" fill="#C8632A" ${S}/><circle cx="22" cy="31" r="4" fill="#E63946" ${S}/><path d="M58 31 h4" ${S}/>`),
  rail: svg(`<path d="M36 4 L14 36 h14 l-6 24 L50 26 H35 l7-22z" fill="#5BC8F5" ${S}/><path d="M33 12 l-10 16" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  rocket: svg(`<path d="M32 4 c10 8 12 22 9 34 H23 C20 26 22 12 32 4z" fill="#DDE3EA" ${S}/><circle cx="32" cy="22" r="5" fill="#5BC8F5" ${S}/><path d="M23 30 l-9 12 9 0z M41 30 l9 12 -9 0z" fill="#FFD23F" ${S}/><path d="M26 42 q6 16 12 0" fill="#FF8C1A" ${S}/>`),
  ufo: svg(`<ellipse cx="32" cy="36" rx="26" ry="9" fill="#2EC4B6" ${S}/><path d="M18 33 a14 14 0 0 1 28 0z" fill="#8EDCFF" ${S}/><circle cx="18" cy="38" r="2.5" fill="#FFD23F"/><circle cx="32" cy="40" r="2.5" fill="#FF5DA2"/><circle cx="46" cy="38" r="2.5" fill="#4ADE80"/><path d="M24 46 l-6 12 h28 l-6-12" fill="#FFF7B0" opacity=".8" ${S}/>`),
  dino: svg(`<path d="M8 40 c4-10 14-14 24-12 l6-12 c2-4 14-4 16 2 v8 c0 4-4 4-8 4 l-2 8 c-2 10-10 14-20 14 h-4 l-2 8 h-6 l1-9 c-4-1-6-4-5-11z" fill="#84CC16" ${S}/><circle cx="46" cy="18" r="2.5" fill="${INK}"/><path d="M20 27 l3-6 3 6 M28 25 l3-6 3 6" fill="#FF8C1A" ${S}/><path d="M26 44 h6" ${S}/>`),
  train: svg(`<rect x="8" y="24" width="30" height="22" rx="3" fill="#F4A259" ${S}/><rect x="34" y="14" width="20" height="32" rx="3" fill="#E63946" ${S}/><rect x="39" y="19" width="10" height="9" rx="2" fill="#8EDCFF" ${S}/><rect x="14" y="12" width="8" height="12" fill="#E07A2F" ${S}/><circle cx="18" cy="50" r="6" fill="#FFD23F" ${S}/><circle cx="44" cy="50" r="6" fill="#FFD23F" ${S}/>`),
  meteor: svg(`<path d="M6 10 L30 30 M14 6 L34 24 M4 20 L24 36" stroke="#FFD23F" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="40" r="16" fill="#7C3AED" ${S}/><circle cx="35" cy="36" r="4" fill="#A78BFA"/><circle cx="46" cy="46" r="3" fill="#A78BFA"/>`),
  robot: svg(`<rect x="16" y="20" width="32" height="26" rx="5" fill="#FF8C1A" ${S}/><rect x="20" y="8" width="24" height="12" rx="4" fill="#2EC4B6" ${S}/><rect x="23" y="12" width="18" height="4" rx="2" fill="#8EF3E9"/><circle cx="32" cy="33" r="7" fill="#fff" ${S}/><path d="M16 28 h-8 v12 M48 28 h8 v12 M24 46 v12 M40 46 v12" fill="none" ${S}/>`),
  crane: svg(`<path d="M16 58 V10 M16 12 H56 M16 12 L8 20 H16 M50 12 v20" fill="none" ${S}/><rect x="44" y="32" width="12" height="8" fill="#FFD23F" ${S}/><path d="M10 58 h14" ${S}/><path d="M16 20 l6-8 M16 30 l6-8 M16 40 l6-8" stroke="#FFD23F" stroke-width="3"/>`),
  pause: svg(`<rect x="16" y="12" width="11" height="40" rx="3" fill="#fff" ${S}/><rect x="37" y="12" width="11" height="40" rx="3" fill="#fff" ${S}/>`),
  play: svg(`<path d="M20 10 L52 32 L20 54z" fill="#4ADE80" ${S}/>`),
  next: svg(`<path d="M10 12 L32 32 L10 52z M32 12 L54 32 L32 52z" fill="#4ADE80" ${S}/>`),
  home: svg(`<path d="M8 32 L32 10 L56 32" fill="none" ${S}/><path d="M16 28 V54 H48 V28" fill="#FFC380" ${S}/><rect x="27" y="38" width="10" height="16" fill="#E63946" ${S}/>`),
  plus: svg(`<path d="M32 12 V52 M12 32 H52" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`),
  minus: svg(`<path d="M12 32 H52" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`),
  rotL: svg(`<path d="M46 20 A18 18 0 1 0 50 38" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M38 8 L52 20 L36 26z" fill="${INK}"/>`),
  rotR: svg(`<path d="M18 20 A18 18 0 1 1 14 38" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M26 8 L12 20 L28 26z" fill="${INK}"/>`),
  map: svg(`<path d="M6 14 L22 8 L42 14 L58 8 V50 L42 56 L22 50 L6 56z" fill="#FFE9A8" ${S}/><path d="M22 8 V50 M42 14 V56" ${S}/><path d="M12 40 q10-14 22-6 t18-12" fill="none" stroke="#E63946" stroke-width="3" stroke-dasharray="4 4"/>`),
  toybox: svg(`<circle cx="20" cy="16" r="7" fill="#C8632A" ${S}/><circle cx="44" cy="16" r="7" fill="#C8632A" ${S}/><circle cx="32" cy="28" r="15" fill="#E07A2F" ${S}/><circle cx="26" cy="25" r="2.5" fill="${INK}"/><circle cx="38" cy="25" r="2.5" fill="${INK}"/><ellipse cx="32" cy="33" rx="6" ry="4" fill="#FFC380" ${S}/><rect x="10" y="40" width="44" height="18" rx="3" fill="#A78BFA" ${S}/>`),
  garage: svg(`<rect x="6" y="24" width="38" height="20" rx="3" fill="#E63946" ${S}/><rect x="40" y="28" width="16" height="16" rx="3" fill="#E63946" ${S}/><rect x="44" y="31" width="9" height="7" fill="#8EDCFF" ${S}/><path d="M10 20 L40 12" stroke="#DDE3EA" stroke-width="5" stroke-linecap="round"/><circle cx="16" cy="48" r="6" fill="${INK}"/><circle cx="46" cy="48" r="6" fill="${INK}"/><rect x="24" y="18" width="8" height="6" fill="#1D4ED8" ${S}/>`),
  gear: svg(`<path d="M32 6 l5 6 8-2 2 8 8 3-3 8 5 6-6 5 1 8-8 1-3 8-8-3-6 5-6-5-8 3-3-8-8-1 1-8-6-5 5-6-3-8 8-3 2-8 8 2z" fill="#B8C2CC" ${S}/><circle cx="32" cy="32" r="9" fill="#fff" ${S}/>`),
  star: svg(`<path d="M32 4 l8 17 18 2 -13 12 4 19 -17-10 -17 10 4-19 -13-12 18-2z" fill="#FFD23F" ${S}/>`),
  starEmpty: svg(`<path d="M32 4 l8 17 18 2 -13 12 4 19 -17-10 -17 10 4-19 -13-12 18-2z" fill="#E4E8F0" ${S}/>`),
  lock: svg(`<path d="M20 28 V20 a12 12 0 0 1 24 0 V28" fill="none" stroke="${INK}" stroke-width="6"/><rect x="12" y="28" width="40" height="28" rx="6" fill="#FFD23F" ${S}/><circle cx="32" cy="40" r="4" fill="${INK}"/><path d="M32 42 v6" ${S}/>`),
  shield: svg(`<path d="M32 4 L54 12 V30 C54 44 44 54 32 60 C20 54 10 44 10 30 V12z" fill="#FFD700" ${S}/><path d="M22 32 l7 7 14-15" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`),
  flag: svg(`<path d="M12 6 V60" ${S}/><path d="M12 8 H52 V36 H12z" fill="#fff" ${S}/><path d="M12 8h10v7H12z M32 8h10v7H32z M22 15h10v7H22z M42 15h10v7H42z M12 22h10v7H12z M32 22h10v7H32z M22 29h10v7H22z M42 29h10v7H42z" fill="${INK}"/>`),
  restart: svg(`<path d="M50 34 A18 18 0 1 1 40 16" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M34 6 L50 14 L38 26z" fill="${INK}"/>`),
  thumbsUp: svg(`<path d="M8 28 h10 v28 H8z" fill="#5BC8F5" ${S}/><path d="M18 30 l10-20 c4-2 8 1 7 6 l-3 10 h16 c4 0 7 4 5 8 l-6 18 c-1 3-3 4-6 4 H18z" fill="#FFC380" ${S}/>`),
  crown: svg(`<path d="M8 48 L12 18 L24 32 L32 12 L40 32 L52 18 L56 48z" fill="#FFD23F" ${S}/><circle cx="32" cy="38" r="4" fill="#E63946"/><path d="M8 54 H56" ${S}/>`),
  speaker: svg(`<path d="M8 24 H20 L34 10 V54 L20 40 H8z" fill="#fff" ${S}/><path d="M42 22 q8 10 0 20 M48 14 q16 18 0 36" fill="none" ${S}/>`),
  music: svg(`<path d="M24 46 V12 L52 6 V40" fill="none" ${S}/><circle cx="18" cy="46" r="7" fill="#A78BFA" ${S}/><circle cx="46" cy="40" r="7" fill="#A78BFA" ${S}/>`),
  boom: svg(`<path d="M32 4 l6 14 14-6 -6 14 14 6 -14 6 6 14 -14-6 -6 14 -6-14 -14 6 6-14 -14-6 14-6 -6-14 14 6z" fill="#FF8C1A" ${S}/><circle cx="32" cy="32" r="8" fill="#FFD23F"/>`),
  voice: svg(`<path d="M8 12 H56 V42 H30 L18 54 V42 H8z" fill="#fff" ${S}/><path d="M18 24 h28 M18 32 h18" ${S}/>`),
  shake: svg(`<rect x="20" y="8" width="24" height="48" rx="5" fill="#fff" ${S}/><path d="M10 20 l-4 6 4 6 -4 6 M54 20 l4 6 -4 6 4 6" fill="none" ${S}/>`),
  turtle: svg(`<ellipse cx="32" cy="36" rx="20" ry="13" fill="#4ADE80" ${S}/><circle cx="56" cy="34" r="6" fill="#84CC16" ${S}/><path d="M16 48 v6 M46 48 v6 M24 30 l8-6 8 6 -8 6z" fill="#2EA84B" ${S}/>`),
  rabbit: svg(`<ellipse cx="34" cy="42" rx="16" ry="13" fill="#fff" ${S}/><path d="M26 30 c-4-12-2-24 2-24 4 0 4 12 2 24 M38 30 c0-12 4-24 8-22 4 2 0 14-4 24" fill="#fff" ${S}/><circle cx="30" cy="38" r="2.5" fill="${INK}"/>`),
  auto: svg(`<circle cx="32" cy="32" r="24" fill="#FFD23F" ${S}/><path d="M22 46 L32 18 L42 46 M26 36 H38" fill="none" ${S}/>`),
  trash: svg(`<path d="M14 18 H50 L46 58 H18z" fill="#E63946" ${S}/><path d="M10 18 H54 M24 18 V10 H40 V18 M26 28 V48 M38 28 V48" fill="none" ${S}/>`),
  check: svg(`<circle cx="32" cy="32" r="26" fill="#4ADE80" ${S}/><path d="M18 33 l10 10 18-20" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`),
  swap: svg(`<path d="M12 26 A20 20 0 0 1 50 20" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M44 8 L54 22 L38 24z" fill="${INK}"/><path d="M52 38 A20 20 0 0 1 14 44" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M20 56 L10 42 L26 40z" fill="${INK}"/>`),
  hand: svg(`<path d="M24 34 V10 c0-6 8-6 8 0 v18 l2-2 c2-4 8-3 8 1 l2-1 c3-3 8-1 8 3 v4 c3-2 7 0 7 4 v8 c0 10-8 18-18 18 h-4 c-8 0-12-4-16-10 l-8-12 c-3-4 2-8 6-5z" fill="#FFE0BD" ${S}/>`),
  arrowDown: svg(`<path d="M22 4 H42 V30 H56 L32 60 L8 30 H22z" fill="#FF5DA2" ${S}/>`),
  crosshair: svg(`<circle cx="32" cy="32" r="18" fill="none" ${S}/><path d="M32 4 v14 M32 46 v14 M4 32 h14 M46 32 h14" ${S}/><circle cx="32" cy="32" r="3" fill="${INK}"/>`),
  hook: svg(`<path d="M32 4 V30" stroke="${INK}" stroke-width="5"/><rect x="24" y="4" width="16" height="10" rx="2" fill="#FFD23F" ${S}/><path d="M32 30 v10 a10 10 0 1 1 -14 -8" fill="none" stroke="#8E9AA8" stroke-width="7" stroke-linecap="round"/>`),
  claw: svg(`<path d="M14 10 q-6 24 10 40 M32 6 q-2 26 2 46 M50 10 q6 24 -10 40" fill="none" stroke="#84CC16" stroke-width="9" stroke-linecap="round"/><path d="M14 10 q-6 24 10 40 M32 6 q-2 26 2 46 M50 10 q6 24 -10 40" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`),
  paint: svg(`<path d="M40 6 l18 18 -22 22 -18-18z" fill="#A78BFA" ${S}/><path d="M18 28 l18 18 -6 6 c-4 4-10 4-14 0 l-4-4 c-4-4-4-10 0-14z" fill="#FFD23F" ${S}/><path d="M14 46 q-8 4 -8 12 q8 0 12-8" fill="#E63946" ${S}/>`),
  sparkle: svg(`<path d="M32 4 q4 24 28 28 q-24 4 -28 28 q-4-24 -28-28 q24-4 28-28z" fill="#FFD23F" ${S}/>`),
  close: svg(`<path d="M16 16 L48 48 M48 16 L16 48" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`),
  key: svg(`<circle cx="20" cy="32" r="12" fill="#FFD23F" ${S}/><path d="M32 32 H58 M50 32 v8 M42 32 v6" fill="none" ${S}/><circle cx="20" cy="32" r="4" fill="#fff" ${S}/>`),
  wood: svg(`<rect x="8" y="14" width="48" height="36" rx="4" fill="#F4A259" ${S}/><path d="M12 24 q20-6 40 0 M12 34 q20 6 40 0 M12 43 q20-5 40 0" fill="none" stroke="#C8632A" stroke-width="2.5"/>`),
  glass: svg(`<rect x="10" y="10" width="44" height="44" rx="4" fill="#8EDCFF" ${S}/><path d="M18 44 L36 18 M30 48 L46 24" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`),
  metal: svg(`<rect x="8" y="12" width="48" height="40" rx="4" fill="#B8C2CC" ${S}/><circle cx="16" cy="20" r="3.5" fill="#FFD23F" ${S}/><circle cx="48" cy="20" r="3.5" fill="#FFD23F" ${S}/><circle cx="16" cy="44" r="3.5" fill="#FFD23F" ${S}/><circle cx="48" cy="44" r="3.5" fill="#FFD23F" ${S}/>`),
  basic: svg(`<rect x="10" y="10" width="44" height="44" rx="6" fill="#E63946" ${S}/><path d="M10 21 h11 v11 h-11z M32 10 h11 v11 h-11z M21 21 h11 v11 h-11z M43 21 h11 v11 h-11z M10 43 h11 v11 h-11z M32 43 h11 v11 h-11z M21 32 h11 v11 h-11z M43 32 h11 v11 h-11z" fill="#FFD23F"/><rect x="10" y="10" width="44" height="44" rx="6" fill="none" ${S}/>`),
  city: svg(`<rect x="6" y="30" width="16" height="26" rx="2" fill="#F4A259" ${S}/><rect x="24" y="14" width="16" height="42" rx="2" fill="#8EDCFF" ${S}/><rect x="42" y="26" width="16" height="30" rx="2" fill="#E63946" ${S}/><path d="M28 22 h8 M28 30 h8 M28 38 h8 M10 38 h8 M46 34 h8 M46 42 h8" stroke="${INK}" stroke-width="3"/><path d="M4 56 H60" ${S}/>`),
  gift: svg(`<rect x="8" y="26" width="48" height="32" rx="4" fill="#FF5DA2" ${S}/><rect x="4" y="18" width="56" height="12" rx="3" fill="#FF8FC4" ${S}/><path d="M32 18 V58" stroke="#FFD23F" stroke-width="7"/><path d="M32 18 V58" fill="none" ${S}/><path d="M32 18 c-6-12-20-12-18-2 c1 4 10 4 18 2z M32 18 c6-12 20-12 18-2 c-1 4-10 4-18 2z" fill="#FFD23F" ${S}/>`),
  towTruck: svg(`<rect x="22" y="26" width="34" height="18" rx="3" fill="#FFD23F" ${S}/><rect x="40" y="16" width="16" height="12" rx="2" fill="#8EDCFF" ${S}/><path d="M24 26 L8 10 M8 10 v14" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M8 24 a4 4 0 1 0 6 2" fill="none" stroke="#8E9AA8" stroke-width="4"/><circle cx="30" cy="48" r="6" fill="${INK}"/><circle cx="50" cy="48" r="6" fill="${INK}"/>`),
  helicopter: svg(`<ellipse cx="30" cy="36" rx="18" ry="13" fill="#E63946" ${S}/><path d="M22 32 a8 8 0 0 1 16 0z" fill="#8EDCFF" ${S}/><path d="M46 34 H60 v-6" fill="none" ${S}/><path d="M8 16 H52 M30 16 v8" ${S}/><path d="M18 52 H44 M24 49 v3 M38 49 v3" ${S}/>`),
  craneTruck: svg(`<rect x="6" y="34" width="44" height="14" rx="3" fill="#FF8C1A" ${S}/><rect x="40" y="24" width="16" height="12" rx="2" fill="#8EDCFF" ${S}/><path d="M14 34 L44 8 M44 8 v16" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><rect x="40" y="22" width="8" height="5" fill="#FFD23F" ${S}/><circle cx="16" cy="52" r="6" fill="${INK}"/><circle cx="42" cy="52" r="6" fill="${INK}"/>`),
  spaceRover: svg(`<rect x="8" y="30" width="48" height="14" rx="4" fill="#fff" ${S}/><path d="M18 30 a14 12 0 0 1 28 0z" fill="#8EDCFF" ${S}/><path d="M48 22 V8" ${S}/><circle cx="48" cy="8" r="3.5" fill="#E63946" ${S}/><circle cx="16" cy="50" r="6" fill="${INK}"/><circle cx="32" cy="50" r="6" fill="${INK}"/><circle cx="48" cy="50" r="6" fill="${INK}"/>`),
  helperBot: svg(`<rect x="16" y="22" width="32" height="26" rx="6" fill="#4ADE80" ${S}/><rect x="22" y="8" width="20" height="14" rx="4" fill="#fff" ${S}/><circle cx="28" cy="15" r="2.5" fill="${INK}"/><circle cx="36" cy="15" r="2.5" fill="${INK}"/><path d="M16 30 h-8 v10 M48 30 h8 v10 M24 48 v10 M40 48 v10" fill="none" ${S}/><path d="M26 34 h12" ${S}/>`),
  fireTruck: svg(`<rect x="4" y="24" width="40" height="20" rx="3" fill="#E63946" ${S}/><rect x="40" y="28" width="18" height="16" rx="3" fill="#E63946" ${S}/><circle cx="14" cy="48" r="6" fill="${INK}"/><circle cx="46" cy="48" r="6" fill="${INK}"/><path d="M8 18 L40 14" stroke="#DDE3EA" stroke-width="5" stroke-linecap="round"/>`),
};

export function icon(name: string): string {
  return ICONS[name] ?? ICONS.star!;
}

export const FAMILY_ICON: Record<string, string> = { laser: 'laser', rail: 'rail', rocket: 'rocket' };
export const CATASTROPHE_ICON: Record<string, string> = { cat_ufo: 'ufo', cat_dino: 'dino', cat_train: 'train', cat_meteor: 'meteor', cat_robot: 'robot' };
export const LEVEL_ICON: Record<string, string> = { train: 'train', dino: 'dino', crane: 'crane', rocket: 'rocket', robot: 'robot' };
export const MATERIAL_ICON: Record<string, string> = { laser: 'wood', rail: 'glass', rocket: 'metal' };
export const RESCUE_ICON: Record<string, string> = {
  'fire-engine': 'fireTruck',
  'police-car': 'shield',
  'tow-truck': 'towTruck',
  helicopter: 'helicopter',
  'crane-truck': 'craneTruck',
  'space-rover': 'spaceRover',
  'helper-bot': 'helperBot',
};

/** Icon for anything that can be unlocked or rewarded: weapons, catastrophes, cosmetics, rescue vehicles. */
export function unlockIcon(id: string): string {
  if (id in WEAPONS) return FAMILY_ICON[WEAPONS[id as WeaponId].family] ?? 'star';
  if (id in CATASTROPHES) return CATASTROPHE_ICON[id] ?? 'star';
  if (id in RESCUE_ICON) return RESCUE_ICON[id]!;
  if (id.startsWith('paint')) return 'paint';
  if (id === 'cursor_hook') return 'hook';
  if (id === 'cursor_ufo') return 'ufo';
  if (id === 'cursor_claw') return 'claw';
  if (id === 'skin_dino_rockets') return 'dino';
  if (id === 'skin_star_zapper') return 'sparkle';
  return 'star';
}
