import { memo } from 'react';
import logo from '../assets/logo.json';
import { C } from '../theme';

interface Props { rows: readonly string[]; palette: Record<string, string | undefined>; size: number; title?: string }

export const PixelArt = memo(function PixelArt({ rows, palette, size, title }: Props) {
  const width = rows[0]!.length;
  const rects = rows.flatMap((row, y) =>
    // Merge equal neighbours into one rect to avoid hairline seams.
    [...row.matchAll(/(.)\1*/g)].flatMap((run) => {
      const fill = palette[run[1]!];
      return fill ? [<rect key={`${run.index}-${y}`} x={run.index} y={y} width={run[0].length} height={1} fill={fill} />] : [];
    }),
  );
  return (
    <svg width={size} height={(size * rows.length) / width} viewBox={`0 0 ${width} ${rows.length}`} shapeRendering="crispEdges" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {rects}
    </svg>
  );
});

export const Logo = ({ size }: { size: number }) => <PixelArt rows={logo.rows} palette={logo.palette} size={size} />;

const FACES: Array<{ name: string; colors: Record<string, string>; rows: string[] }> = [
  { name: 'Visor pilot', colors: { a: C.ink, b: C.red, c: C.paper }, rows: ['..aaaaaa..', '.aaaaaaaa.', 'aaaaaaaaaa', 'abbbbbbbba', 'abcbbbbbba', 'abbbbbbbba', 'aaaaaaaaaa', '.aaccccaa.', '..aaaaaa..', '...a..a...'] },
  { name: 'Antenna bot', colors: { a: C.clay, b: C.ink, c: C.red }, rows: ['....c.....', '....a.....', '.aaaaaaaa.', '.abbaabba.', '.abcaabca.', '.aaaaaaaa.', 'aaabbbbaaa', '.aaaaaaaa.', '..a....a..', '..aa..aa..'] },
  { name: 'Sprout', colors: { a: C.brown, b: C.ink, c: C.sand }, rows: ['..aa..aa..', '...aaaa...', '....aa....', '..cccccc..', '.cccccccc.', '.cbccccbc.', '.cccccccc.', '.ccbbbbcc.', '..cccccc..', '..........'] },
  { name: 'Night cat', colors: { a: C.ink, b: C.sand, c: C.red }, rows: ['.a......a.', '.aa....aa.', '.aaaaaaaa.', 'aaaaaaaaaa', 'aabbaabbaa', 'aabbaabbaa', 'aaaaccaaaa', '.aaaaaaaa.', '..aaaaaa..', '..........'] },
  { name: 'Ember', colors: { a: C.red, b: C.ink, c: C.sand }, rows: ['.....a....', '...a.aa...', '..aa.aaa..', '..aaaaaaa.', '.aaaccaaa.', '.abaccaba.', '.aaccccaa.', '.aaccccaa.', '..aaccaa..', '...aaaa...'] },
  { name: 'Drip', colors: { a: C.brown, b: C.ink, c: C.paper }, rows: ['....aa....', '....aa....', '...aaaa...', '..aaaaaa..', '.aacaaaaa.', '.acaaaaaa.', '.aabaabaa.', '.aaaaaaaa.', '..aabbaa..', '...aaaa...'] },
];
export const AVATARS = FACES.map((f) => f.name);
export const Avatar = ({ index, size }: { index: number; size: number }) => {
  const face = FACES[index] ?? FACES[0]!;
  return <PixelArt rows={face.rows} palette={face.colors} size={size} title={face.name} />;
};
