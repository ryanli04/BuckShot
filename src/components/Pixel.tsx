type Palette = Record<string, string>;

/** Renders a grid of single-character pixels; '.' is transparent. */
export function PixelArt({ rows, palette, size, title }: { rows: string[]; palette: Palette; size: number; title?: string }) {
  const w = rows[0].length;
  const h = rows.length;
  const rects: JSX.Element[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < w) {
      const c = row[x];
      let run = 1;
      while (x + run < w && row[x + run] === c) run++;
      if (c !== '.' && palette[c]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={palette[c]} />);
      x += run;
    }
  });
  return (
    <svg width={size} height={(size * h) / w} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {rects}
    </svg>
  );
}

export const LOGO_ROWS = [
  '.kkkkkkkkkkkkkk.',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkwak',
  'kkkkkkkkkkkkaakk',
  'kkkkkkkkkkkaaaak',
  'kkkkkkkkkkkkaakk',
  'kkkkkkkkkkkaakkk',
  'kkcckcckcckkkkkk',
  'kckkckkckkckkkkk',
  'kckkckkckkckkkkk',
  'cckkkkkkkkcccckk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  '.kkkkkkkkkkkkkk.',
];
export const LOGO_PALETTE = { k: '#0b2018', c: '#e9a84a', a: '#39f0c0', w: '#e6fff6' };

export function PixelLogo({ size = 30 }: { size?: number }) {
  return <PixelArt rows={LOGO_ROWS} palette={LOGO_PALETTE} size={size} />;
}

const BOLT = [
  '...xx',
  '..xx.',
  '.xx..',
  'xxxxx',
  '..xx.',
  '.xx..',
  'xx...',
];

export function PixelBolt({ on, size = 18 }: { on: boolean; size?: number }) {
  return <PixelArt rows={BOLT} palette={{ x: on ? 'var(--copper)' : 'var(--line)' }} size={size} />;
}
