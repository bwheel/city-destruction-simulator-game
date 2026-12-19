// §9.1 "what does this button do?": hover explain data. Pure data.
// Each entry is a tiny looping picture (an icon plus a CSS animation) and an optional voice line (≤ 3 words).

export type ExplainAnim =
  | 'spin-left' // a tiny city turns left
  | 'spin-right'
  | 'grow' // zoom in
  | 'shrink' // zoom out
  | 'swoop' // camera swoops back home
  | 'freeze' // the game stops (pause)
  | 'wave' // the checkered flag waves (finish)
  | 'slide' // fast-forward (skip)
  | 'bounce' // generic: the icon hops
  | 'pop-apart' // weapons: the material block pops apart
  | 'drag'; // catastrophes: a hand drags it onto the city

export interface ExplainDef {
  /** icon shown in the bubble */
  icon: string;
  anim: ExplainAnim;
  voice?: string;
}

export const UI_EXPLAIN: Record<string, ExplainDef> = {
  // in-level HUD
  rotL: { icon: 'city', anim: 'spin-left', voice: 'Spin!' },
  rotR: { icon: 'city', anim: 'spin-right', voice: 'Spin!' },
  zoomIn: { icon: 'city', anim: 'grow', voice: 'Zoom in!' },
  zoomOut: { icon: 'city', anim: 'shrink', voice: 'Zoom out!' },
  home: { icon: 'city', anim: 'swoop', voice: 'Go home!' },
  pause: { icon: 'city', anim: 'freeze', voice: 'Pause!' },
  finish: { icon: 'flag', anim: 'wave', voice: 'All done!' },
  skip: { icon: 'next', anim: 'slide', voice: 'Skip!' },
  // menus
  play: { icon: 'boom', anim: 'bounce', voice: 'Play!' },
  map: { icon: 'map', anim: 'bounce', voice: 'Pick a city!' },
  toybox: { icon: 'paint', anim: 'bounce', voice: 'Your toys!' },
  garage: { icon: 'fireTruck', anim: 'slide', voice: 'Rescue team!' },
  settings: { icon: 'gear', anim: 'spin-right' },
  resume: { icon: 'play', anim: 'bounce', voice: 'Keep going!' },
  restart: { icon: 'restart', anim: 'spin-right', voice: 'Again!' },
  next: { icon: 'next', anim: 'slide', voice: 'Next city!' },
  back: { icon: 'home', anim: 'bounce', voice: 'Go back!' },
};

/** Spoken when hovering a weapon or catastrophe that is still locked. */
export const LOCKED_VOICE = 'Keep smashing!';
/** Spoken when hovering a locked island on the Level Map. */
export const LOCKED_ISLAND_VOICE = 'Finish first!';
