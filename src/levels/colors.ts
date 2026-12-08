// ヘビ・ギミックの配色（旧 Expo 版 src/theme.ts から盤面に要る部分だけ移した）。
// ヘビの色はステージ定義（Snake.color）に入るので、ここを変えると全ステージの見た目が変わる。

export type SnakeSkin = { body: string; dark: string; light: string };

export const snakeSkins = {
  green: { body: '#5DC94F', dark: '#2C7F31', light: '#95EE87' },
  sky: { body: '#4FB8E8', dark: '#256F98', light: '#9BDFF8' },
  pink: { body: '#F06CA8', dark: '#A32E63', light: '#FBB1D0' },
  amber: { body: '#F5A623', dark: '#A96605', light: '#FBD08A' },
} as const satisfies Record<string, SnakeSkin>;

export const snakeColors = {
  green: snakeSkins.green.body,
  sky: snakeSkins.sky.body,
  pink: snakeSkins.pink.body,
  amber: snakeSkins.amber.body,
} as const;

const skinList: SnakeSkin[] = Object.values(snakeSkins);

/** Level の color から陰・ハイライトの色を引く。知らない色は緑。 */
export const skinFor = (color: string): SnakeSkin =>
  skinList.find((s) => s.body.toLowerCase() === color.toLowerCase()) ?? snakeSkins.green;

/** ゲート・スイッチは group ごと、ワープ穴はペアごとに色を変える（ヘビの色と離す）。 */
export const gateGroups = [
  { main: '#14B8A6', dark: '#0F766E' },
  { main: '#1D4ED8', dark: '#1E3A8A' },
  { main: '#9D174D', dark: '#831843' },
] as const;

export const warpPairs = [
  { main: '#C026D3', dark: '#701A75' },
  { main: '#92400E', dark: '#451A03' },
  { main: '#475569', dark: '#1E293B' },
] as const;

export const colorForGroup = (group: string, palette: readonly { main: string; dark: string }[]) => {
  let hash = 0;
  for (let i = 0; i < group.length; i++) hash = (hash * 31 + group.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
};
