// Compact song data for the step sequencer (§8.5). 16-bar loops in major keys, 110–130 BPM.

export interface Song {
  bpm: number;
  /** MIDI note of the key's root */
  root: number;
  /** 0..1 swing on off-beat 16ths */
  swing: number;
  /** chord per bar as major-scale degree (0 = I), 4-bar phrase */
  chords: number[];
  /** 16-step bass rhythm: x = root, o = fifth, + = octave, . = rest */
  bass: string;
  /** 4 bars × 16 steps of lead scale degrees ('.' rest), letters a-j → degree 0..9 */
  lead: string[];
  /** variation phrase used for bars 9–12 */
  leadB: string[];
  kick: string;
  snare: string;
  hat: string;
  /** extra percussion voice: 'bongo' | 'clank' | 'none' */
  perc: string;
  percPat: string;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  chordWave: OscillatorType;
}

export const SONGS: Record<string, Song> = {
  menu: {
    bpm: 112, root: 60, swing: 0.1, chords: [0, 3, 4, 0],
    bass: 'x...o...x...o...',
    lead: ['e...g...h...g...', 'f...e...d...c...', 'd...e...f...h...', 'e.......c.......'],
    leadB: ['h...g...e...g...', 'f...h...j...h...', 'g...f...e...d...', 'c.......e.......'],
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', perc: 'none', percPat: '',
    leadWave: 'triangle', bassWave: 'triangle', chordWave: 'sine',
  },
  train: {
    bpm: 120, root: 62, swing: 0.25, chords: [0, 4, 3, 4],
    bass: 'x.o.x.o.x.o.x.o.',
    lead: ['c.e.g.e.h...g...', 'f.e.d.e.f...d...', 'e.f.g.h.j...h...', 'g.f.e.d.c.......'],
    leadB: ['h.h.g.e.c...e...', 'd.d.e.f.g...f...', 'e.g.h.g.e.c.d.e.', 'c...g...c.......'],
    kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: 'xxxxxxxxxxxxxxxx', perc: 'none', percPat: '',
    leadWave: 'square', bassWave: 'triangle', chordWave: 'triangle',
  },
  dino: {
    bpm: 116, root: 58, swing: 0.15, chords: [0, 5, 3, 4],
    bass: 'x..x..o.x..x..o.',
    lead: ['e..g..e.c.......', 'f..e..d.f.......', 'g..h..g.e..d....', 'c..e..g.e.......'],
    leadB: ['h..j..h.g.......', 'f..g..f.e.......', 'd..e..f.g..e....', 'c.......c.......'],
    kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x...x...x...x.', perc: 'bongo', percPat: 'x.x..x.xx.x..x..',
    leadWave: 'triangle', bassWave: 'sine', chordWave: 'triangle',
  },
  construction: {
    bpm: 122, root: 57, swing: 0.05, chords: [0, 3, 0, 4],
    bass: 'x.x.o.x.x.x.o.+.',
    lead: ['c.c.e.g.......g.', 'f.f.e.d.........', 'c.c.e.g...h.g...', 'f.e.d.c.........'],
    leadB: ['h.h.g.e.......e.', 'f.f.g.h.........', 'j.h.g.e...d.e...', 'c...e...c.......'],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', perc: 'clank', percPat: '..x...x...x..x.x',
    leadWave: 'square', bassWave: 'sawtooth', chordWave: 'triangle',
  },
  space: {
    bpm: 126, root: 64, swing: 0, chords: [0, 5, 3, 4],
    bass: 'x...x...o...x...',
    lead: ['cegjcegjcegjcegj', 'fhjhfhjhfhjhfhjh', 'dfhfdfhfdfhfdfhf', 'egjgegjgegjgegjg'],
    leadB: ['jgecjgecjgecjgec', 'hfdbhfdbhfdbhfdb', 'fdbfdbfdbfdbfdbf', 'gecgecgecgecgecg'],
    kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.', perc: 'none', percPat: '',
    leadWave: 'triangle', bassWave: 'sine', chordWave: 'sine',
  },
  robot: {
    bpm: 128, root: 60, swing: 0.2, chords: [0, 0, 3, 4],
    bass: 'x..x..x.o..o.x+.',
    lead: ['e.e...g.e.d.c...', 'e.e...g.h...g...', 'f.f...h.f.e.d...', 'e.d.c.d.e.......'],
    leadB: ['j...h...g...e...', 'j...h...g.h.j...', 'h...g...f...d...', 'c.e.g.j.c.......'],
    kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', perc: 'clank', percPat: '......x.......x.',
    leadWave: 'square', bassWave: 'square', chordWave: 'triangle',
  },
  finale: {
    bpm: 130, root: 60, swing: 0.1, chords: [0, 4, 5, 3],
    bass: 'x.x.o.o.x.x.+.o.',
    lead: ['c.e.g.j.h.g.e...', 'g.h.j.h.g.e.d...', 'e.f.g.h.j.h.g...', 'j...h...j.......'],
    leadB: ['j.h.g.e.g.h.j...', 'h.g.e.d.e.g.h...', 'g.e.d.c.d.e.g...', 'c.......c.......'],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', perc: 'bongo', percPat: 'x..x..x..x..x.x.',
    leadWave: 'square', bassWave: 'triangle', chordWave: 'triangle',
  },
};
