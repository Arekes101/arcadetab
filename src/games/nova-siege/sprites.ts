import type { RaiderKind } from './logic';

export const SHIP = [
  '....w....',
  '...ccc...',
  '...cyc...',
  '.c.ccc.c.',
  'cc.cbc.cc',
  'ccccbcccc',
  'cb.c.c.bc',
  'p..p.p..p',
];

export const RAIDER_SPRITES: Record<RaiderKind, string[]> = {
  // A spinning seed
  mote: [
    '...m...',
    '..mMm..',
    '.mM.Mm.',
    'mM.y.Mm',
    '.mM.Mm.',
    '..mMm..',
    '...m...',
  ],
  // A crescent with a barrel
  lancer: [
    'l.......l',
    'lL.....Ll',
    '.lLl.lLl.',
    '..lLyLl..',
    '..lLLLl..',
    '...lLl...',
    '....w....',
  ],
  // A plated hexagon
  warden: [
    '...aaaaa...',
    '..aAAAAAa..',
    '.aAaaaaaAa.',
    'aAaa.y.aaAa',
    'aAa.yyy.aAa',
    'aAaa.y.aaAa',
    '.aAaaaaaAa.',
    '..aAAAAAa..',
    '...aa.aa...',
  ],
};

export const PALETTE: Record<string, string> = {
  w: '#F8FAFC', c: '#22D3EE', b: '#0E7490', y: '#FACC15', p: '#A855F7',
  m: '#A855F7', M: '#6B21A8', l: '#F472B6', L: '#9D174D', a: '#FB923C', A: '#9A3412',
};
export const FLASH: Record<string, string> = Object.fromEntries(Object.keys(PALETTE).map((k) => [k, '#F8FAFC']));
