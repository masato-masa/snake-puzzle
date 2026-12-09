// ヘビの体の部品（ChatGPT 製の 3×2 シート assets-src/snake-parts2.png）を切り出し、盤面で組み立てる部品にする（2026-12-09）。
//
//   node scripts/slice-snake.mjs   → public/art/snake/<色>-<部品>.png（256×256、透明）
//
// 部品: head（右向き）・head-happy・straight（横）・curve（左辺の中央と下辺の中央をつなぐ）・tail（左辺につながり右へ細る）。
// どの部品も「つなぎ目の断面がマスの辺の中央にぴったり来る」ように置く。Board.tsx は回転・反転だけで使う（CSS で位置は直さない）。
//  - curve は ChatGPT の絵（太さ・縮尺が straight と合わなかった）を使わず、straight の絵を 1/4 円に曲げて作る（継ぎ目の太さが必ず合う）。
//  - 他の色（sky / pink / amber）は、緑の画素だけ色相を回して作る（目・ほっぺ・輪郭・お腹は動かさない）。
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = 'assets-src/snake-parts2.png';
const OUT = 'public/art/snake';
const S = 256; // 1 マスの画素数
const KY = 1.12; // 縦だけ少し伸ばして、体を太く見せる（全部品に同じ値）
mkdirSync(OUT, { recursive: true });

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;

// ---- 背景（外周から続く白）を透明に ----
const tol = 236;
const isBg = (i) => data[i * 4 + 3] === 0 || (data[i * 4] >= tol && data[i * 4 + 1] >= tol && data[i * 4 + 2] >= tol);
const bg = new Uint8Array(W * H);
{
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
    if (lum > 200) data[i * 4 + 3] = Math.round(255 * (1 - (lum - 200) / 55) * 0.8);
  }
}

// ---- 部品ごとの外接矩形（連結成分）----
const lab = new Int32Array(W * H).fill(-1);
const boxes = [];
for (let s = 0; s < W * H; s++) {
  if (lab[s] >= 0 || data[s * 4 + 3] < 128) continue;
  const id = boxes.length;
  const b = { x0: W, y0: H, x1: 0, y1: 0, n: 0 };
  const st = [s];
  lab[s] = id;
  while (st.length) {
    const i = st.pop();
    const x = i % W, y = (i / W) | 0;
    b.n++;
    if (x < b.x0) b.x0 = x;
    if (x > b.x1) b.x1 = x;
    if (y < b.y0) b.y0 = y;
    if (y > b.y1) b.y1 = y;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (lab[j] < 0 && data[j * 4 + 3] >= 128) {
          lab[j] = id;
          st.push(j);
        }
      }
  }
  boxes.push(b);
}
const big = boxes.filter((b) => b.n > 8000);
if (big.length !== 5) throw new Error(`部品が 5 つに分かれない: ${big.length}`);
const top = big.filter((b) => (b.y0 + b.y1) / 2 < H / 2).sort((a, b) => a.x0 - b.x0);
const bottom = big.filter((b) => (b.y0 + b.y1) / 2 >= H / 2).sort((a, b) => a.x0 - b.x0);
const [headB, happyB, straightB] = top;
const [curveB, tailB] = bottom; // curve は使わない（straight から作る）
void curveB;

/** 外接矩形の中身を RGBA で取り出す（ほかの部品の画素は消す）。 */
function crop(b) {
  const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (b.y0 + y) * W + b.x0 + x;
      const o = (y * w + x) * 4;
      if (data[i * 4 + 3] === 0) continue;
      // 隣の部品に属する画素は入れない（連結成分が違うものを除く。縁の半透明は lab=-1 なので残す）
      const l = lab[i];
      if (l >= 0 && boxes[l] !== b) continue;
      out[o] = data[i * 4]; out[o + 1] = data[i * 4 + 1]; out[o + 2] = data[i * 4 + 2]; out[o + 3] = data[i * 4 + 3];
    }
  return { buf: out, w, h };
}

/** 断面（左端の列）で、不透明な行の範囲。 */
function leftSpan(p) {
  let a = -1, z = -1;
  const col = 2;
  for (let y = 0; y < p.h; y++) if (p.buf[(y * p.w + col) * 4 + 3] > 128) { if (a < 0) a = y; z = y; }
  return [a, z];
}

const k = S / (straightB.x1 - straightB.x0 + 1); // 横の縮尺（straight の幅 = 1 マス）
const resize = async (p, sx, sy) => sharp(p.buf, { raw: { width: p.w, height: p.h, channels: 4 } }).resize(Math.round(p.w * sx), Math.round(p.h * sy), { kernel: 'lanczos3' }).raw().toBuffer({ resolveWithObject: true });
const blank = () => new Float32Array(S * S * 4);
function place(dst, img, x0, y0) {
  const { data: d, info: inf } = img;
  for (let y = 0; y < inf.height; y++)
    for (let x = 0; x < inf.width; x++) {
      const X = x0 + x, Y = y0 + y;
      if (X < 0 || Y < 0 || X >= S || Y >= S) continue;
      const o = (y * inf.width + x) * 4, t = (Y * S + X) * 4;
      for (let c = 0; c < 4; c++) dst[t + c] = d[o + c];
    }
}

// ---- straight ----
const sp = crop(straightB);
const sImg = await resize(sp, k, k * KY);
const straight = blank();
place(straight, sImg, 0, Math.round((S - sImg.info.height) / 2));
const T = sImg.info.height; // 体の太さ（画素）

// ---- tail（左端の断面の中心を縦の中央に。左端を 0 に）----
const tp = crop(tailB);
const [ta, tz] = leftSpan(tp);
const tImg = await resize(tp, k, k * KY);
const tail = blank();
place(tail, tImg, 0, Math.round(S / 2 - ((ta + tz) / 2) * k * KY));

// ---- head（左端の首の中心を縦の中央に。左端を 0 に）----
async function headOf(b) {
  const hp = crop(b);
  const [ha, hz] = leftSpan(hp);
  const img = await resize(hp, k, k * KY);
  const out = blank();
  place(out, img, 0, Math.round(S / 2 - ((ha + hz) / 2) * k * KY));
  return out;
}
const head = await headOf(headB);
const happy = await headOf(happyB);

// ---- curve: straight を 1/4 円（中心 = マスの左下の角、半径 = 半マス）に曲げる。背中が外側 ----
const curve = blank();
const SS = 3; // 縁をなめらかにする重ね標本
const srcAt = (u, v) => {
  // straight の画素（バイリニア）。u, v は 0..1
  const x = Math.min(S - 1.001, Math.max(0, u * (S - 1)));
  const y0 = Math.round((S - T) / 2);
  const y = Math.min(S - 1.001, Math.max(0, y0 + v * (T - 1)));
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const px = (X, Y, c) => straight[(Y * S + X) * 4 + c];
  const r = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    const a = px(xi, yi, c) * (1 - fx) + px(xi + 1, yi, c) * fx;
    const b = px(xi, yi + 1, c) * (1 - fx) + px(xi + 1, yi + 1, c) * fx;
    r[c] = a * (1 - fy) + b * fy;
  }
  return r;
};
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++) {
    const acc = [0, 0, 0, 0];
    let cnt = 0;
    for (let sy = 0; sy < SS; sy++)
      for (let sx = 0; sx < SS; sx++) {
        cnt++;
        const px = x + (sx + 0.5) / SS, py = y + (sy + 0.5) / SS;
        const dx = px, dy = S - py;
        const r = Math.hypot(dx, dy);
        const th = Math.atan2(dy, dx);
        const v = 1 - (r - (S / 2 - T / 2)) / T; // 外側 = 0（背中）
        if (v < 0 || v > 1 || th < 0 || th > Math.PI / 2) continue;
        const u = 1 - th / (Math.PI / 2);
        const c = srcAt(u, v);
        // 色は α 重み付きで足す
        acc[0] += c[0] * c[3]; acc[1] += c[1] * c[3]; acc[2] += c[2] * c[3]; acc[3] += c[3];
      }
    const t = (y * S + x) * 4;
    if (acc[3] > 0) {
      curve[t] = acc[0] / acc[3]; curve[t + 1] = acc[1] / acc[3]; curve[t + 2] = acc[2] / acc[3];
      curve[t + 3] = acc[3] / cnt;
    }
  }

// ---- 色（緑 → 空・桃・橙）----
const rgb2hsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const hsl2rgb = (h, s, l) => {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
};
// target = 緑の色相（約 95°）を移す先。色相のばらつき（斑点は黄緑寄り）は 0.3 倍に縮めて、虹色に割れないようにする。
const SKINS = { green: { target: 0 }, sky: { target: 202, sat: 0.95 }, pink: { target: 338, sat: 0.8, light: 0.06 }, amber: { target: 36, sat: 1.15, light: 0.02 } };
function tint(src, sk) {
  const out = Float32Array.from(src);
  if (!sk.target) return out;
  for (let i = 0; i < S * S; i++) {
    const [h, s, l] = rgb2hsl(out[i * 4], out[i * 4 + 1], out[i * 4 + 2]);
    if (out[i * 4 + 3] === 0 || h < 62 || h > 150 || s < 0.22) continue;
    const w = Math.min(1, (h - 62) / 12, (150 - h) / 12); // 範囲の縁はなだらかに
    const nh = (sk.target + (h - 95) * 0.3 + 360) % 360;
    const mix = (a, b2) => a + (b2 - a) * w;
    const [r, g, b] = hsl2rgb(mix(h, nh), Math.min(1, s * (sk.sat ?? 1)), Math.min(0.95, l + (sk.light ?? 0)));
    out[i * 4] = r; out[i * 4 + 1] = g; out[i * 4 + 2] = b;
  }
  return out;
}

const parts = { head, 'head-happy': happy, straight, curve, tail };
for (const [skin, sk] of Object.entries(SKINS))
  for (const [name, px] of Object.entries(parts)) {
    const t = tint(px, sk);
    const buf = Buffer.alloc(S * S * 4);
    for (let i = 0; i < t.length; i++) buf[i] = Math.max(0, Math.min(255, Math.round(t[i])));
    await sharp(buf, { raw: { width: S, height: S, channels: 4 } }).png({ compressionLevel: 9 }).toFile(`${OUT}/${skin}-${name}.png`);
  }
console.log('body thickness', (T / S).toFixed(3), 'cell');
console.log('wrote', Object.keys(SKINS).length * Object.keys(parts).length, 'files');
