import { C } from '../../theme';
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
  w: C.paper, c: C.tan, b: C.clay, y: C.paper, p: C.red,
  m: C.sand, M: C.brown, l: '#D9534B', L: '#7A1D1A', a: C.clay, A: C.brown,
};
export const FLASH: Record<string, string> = Object.fromEntries(Object.keys(PALETTE).map((k) => [k, C.paper]));
