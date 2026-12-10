export const TAG_COLORS = [
  '#ffe45e',
  '#9be36d',
  '#ff9ecf',
  '#82cfff',
  '#ffb65c',
  '#c7aeff',
  '#73e6d3',
  '#ff8f7a',
  '#c9d1d6',
];

export function nextColor(used: string[]): string {
  const counts = TAG_COLORS.map((c) => used.filter((u) => u === c).length);
  return TAG_COLORS[counts.indexOf(Math.min(...counts))];
}

export function tagStyle(color: string) {
  return { '--tag': color } as React.CSSProperties;
}

export function modeStyle(color: string) {
  return { '--mode': color } as React.CSSProperties;
}
