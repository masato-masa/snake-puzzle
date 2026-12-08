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

/** ホーム・待ち画面・クリア画面のヘビ。 */
export const MASCOT = {
  normal: A('snake-normal'),
  blink: A('snake-blink'),
  happy: A('snake-happy'),
  sad: A('snake-sad'),
} as const;

// 盤面の絵は最初の盤より先に読ませる。後から届くと、ヘビの顔や岩が一瞬消えて見える。
if (typeof Image !== 'undefined') {
  for (const src of [...Object.values(TILE), ...Object.values(MASCOT)]) {
    const img = new Image();
    img.src = src;
  }
}
