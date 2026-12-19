// §8.2 palette. Pure data (no three import) so builders and tests can use it.

export const PALETTE = {
  skyTop: '#7CC8FF',
  skyBottom: '#E3F6FF',
  grass: '#7ED957',
  gridLine: '#6BC24A',
  road: '#5B6178',
  roadDash: '#FFD23F',
  dirt: '#C99A6B',
  water: '#4FB8F0',
  wood: ['#F4A259', '#E07A2F', '#FFC380'],
  woodGrain: '#C8632A',
  glass: ['#5BC8F5', '#8EDCFF', '#2E9BE0'],
  glassOpacity: 0.65,
  metal: ['#B8C2CC', '#8E9AA8', '#DDE3EA'],
  bolts: '#FFD23F',
  /** basic toys: glossy primary toy-block paint (checker pattern, §4.1) */
  basic: ['#E63946', '#FFD23F', '#4ADE80', '#A78BFA', '#3B82F6'],
  toyWindow: '#FFF3B0',
  accents: ['#E63946', '#FFD23F', '#4ADE80', '#A78BFA', '#FF5DA2'],
  fireRed: '#E63946',
  policeBlue: '#1D4ED8',
  shieldGold: '#FFD700',
  puff: ['#FFFFFF', '#F1F1F1'],
  confetti: ['#FF5DA2', '#FFD23F', '#4ADE80', '#60A5FA', '#A78BFA', '#FF8C1A'],
  uiInk: '#1E2A4A',
  uiPanel: '#FFFFFF',
  tire: '#2B2F3A',
  leaf: ['#3FBF5A', '#58D26F', '#2EA84B'],
  rail: '#8E9AA8',
  sleeper: '#8A5A3B',
  toast: '#FF8C1A',
  white: '#FFFFFF',
  dark: '#2B2F3A',
  teal: '#2EC4B6',
  lime: '#84CC16',
  orange: '#FF8C1A',
  purple: '#7C3AED',
} as const;

export function hex(c: string): number {
  return parseInt(c.slice(1), 16);
}

/** All hex strings used anywhere in the palette (for the data test). */
export function allPaletteColors(): string[] {
  const out: string[] = [];
  for (const v of Object.values(PALETTE)) {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) out.push(...v);
  }
  return out;
}
