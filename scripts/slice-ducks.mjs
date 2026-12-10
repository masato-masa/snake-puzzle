// カルガモのヒナの部品（ChatGPT 製の 4 列×4 行シート assets-src/duck-parts1.png）を切り出す（2026-12-10）。
//   node scripts/slice-ducks.mjs   → public/art/duck/<色>-<部品>.png（256×256、透明）
// 列: head（先頭・リボン）/ head-happy / body / tail（小さい）。行: green / sky / pink / amber。顔はすべて右向き（横から見た姿）。
// 全部品に共通の縮尺をかけ、頭と最後尾の大きさの違いを保つ。Board.tsx は左右反転だけで向きを合わせる（上下逆さにしない）。
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = 'assets-src/duck-parts1.png';
const OUT = 'public/art/duck';
const S = 256;
const FILL = 0.9;
const COLS = ['head', 'head-happy', 'body', 'tail'];
const ROWS = ['green', 'sky', 'pink', 'amber'];
mkdirSync(OUT, { recursive: true });

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const tol = 238;
const isBg = (i) => data[i * 4 + 3] === 0 || (data[i * 4] >= tol && data[i * 4 + 1] >= tol && data[i * 4 + 2] >= tol);
const bg = new Uint8Array(W * H);
const st = [];
for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
while (st.length) {
  const i = st.pop();
  if (bg[i] || !isBg(i)) continue;
  bg[i] = 1;
  data[i * 4 + 3] = 0;
  const x = i % W, y = (i / W) | 0;
  if (x > 0) st.push(i - 1);
  if (x < W - 1) st.push(i + 1);
  if (y > 0) st.push(i - W);
  if (y < H - 1) st.push(i + W);
}
for (let i = 0; i < W * H; i++) {
  if (bg[i]) continue;
  const x = i % W, y = (i / W) | 0;
  const near = (x > 0 && bg[i - 1]) || (x < W - 1 && bg[i + 1]) || (y > 0 && bg[i - W]) || (y < H - 1 && bg[i + W]);
  if (!near) continue;
  const lum = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
  if (lum > 205) data[i * 4 + 3] = Math.round(255 * (1 - (lum - 205) / 50) * 0.8);
}
const cw = Math.floor(W / 4), ch = Math.floor(H / 4);
const cells = [];
for (let r = 0; r < 4; r++)
  for (let c = 0; c < 4; c++) {
    const raw = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: c * cw, top: r * ch, width: cw, height: ch }).png().toBuffer();
    const t = await sharp(raw).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    cells.push({ name: `${ROWS[r]}-${COLS[c]}`, buf: t.data, w: t.info.width, h: t.info.height, col: COLS[c] });
  }
// 縮尺は列ごとに共通ではなく、全体で 1 つ（行ごとの大きさのばらつきは trim 後の寸法に出る）。
// ただし同じ列の 4 色は同じ大きさにそろえる（色で大きさが変わらないように、列の最大寸法で割る）。
const colMax = {};
for (const c of cells) colMax[c.col] = Math.max(colMax[c.col] ?? 0, c.w, c.h);
const biggest = Math.max(...Object.values(colMax));
const scale = (S * FILL) / biggest;
for (const c of cells) {
  const k = scale * (c.col === 'tail' ? colMax.tail / colMax.tail : 1);
  const w = Math.max(1, Math.round(c.w * k)), h = Math.max(1, Math.round(c.h * k));
  const rs = await sharp(c.buf).resize(w, h).toBuffer();
  await sharp({ create: { width: S, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: rs, gravity: 'centre' }])
    .png({ compressionLevel: 9, palette: true, quality: 92 })
    .toFile(`${OUT}/${c.name}.png`);
  console.log(c.name.padEnd(18), `${c.w}x${c.h} → ${w}x${h}`);
}
