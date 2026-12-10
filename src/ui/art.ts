// 絵の置き場所。public/art/ にある（ChatGPT で生成 → scripts/slice-art.mjs で切り出し）。
// GitHub Pages はサブパス配信なので BASE_URL を必ず前置する。
const A = (name: string) => `${import.meta.env.BASE_URL}art/${name}.png`;

export const TILE = {
  rock: A('rock'),
  sand: A('sand'),
  target: A('target'),
  /** ヘビの顔（上向き）。盤面では向きに合わせて回す。 */
  face: A('face'),
  faceHappy: A('face-happy'),
} as const;

/** 盤面のカルガモのヒナの部品（scripts/slice-ducks.mjs が ChatGPT の絵から作る。どれも 1 マスぶんの透明 PNG。顔は右向き）。 */
export type SkinName = 'green' | 'sky' | 'pink' | 'amber';
export type SnakePart = 'head' | 'head-happy' | 'body' | 'tail';
export const partUrl = (skin: SkinName, part: SnakePart): string => `${import.meta.env.BASE_URL}art/duck/${skin}-${part}.png`;
export const SKIN_NAMES: SkinName[] = ['green', 'sky', 'pink', 'amber'];

/** ホーム・待ち画面・クリア画面のカルガモ親子。 */
export const MASCOT = {
  normal: A('duck-normal'),
  blink: A('duck-blink'),
  happy: A('duck-happy'),
  sad: A('duck-sad'),
} as const;

// 盤面の絵は最初の盤より先に読ませる。後から届くと、ヘビの顔や岩が一瞬消えて見える。
if (typeof Image !== 'undefined') {
  const parts = SKIN_NAMES.flatMap((k) => (['head', 'head-happy', 'body', 'tail'] as SnakePart[]).map((p) => partUrl(k, p)));
  for (const src of [...Object.values(TILE), ...Object.values(MASCOT), ...parts]) {
    const img = new Image();
    img.src = src;
  }
}
