// ChatGPT に描かせた素材シートを、1 つずつの PNG に切り出す（にゃんどくの slice-cats.mjs と同じ考え方）。
//
//   node scripts/slice-art.mjs
//
// 1. 白い背景は、外周から続いている「ほぼ白」の画素だけを透明にする（塗りつぶし）。
//    絵の中の白（目のハイライトなど）は外周とつながっていないので残る。
// 2. 格子の各マスをアルファの外接矩形で切り詰め、同じシートの中では共通の縮尺をかけて
//    透明な正方形の中央に置く（表情を切り替えた瞬間に大きさが変わらないように）。
//
// ※ duck-*.png（マスコット）は 512×512 に出したあと、上下の透明部分を落として 512×256 にしている（slice 後に node で crop。scripts/crop-duck-mascot.mjs）。
// 元画像は assets-src/ に置き、game-assets リポジトリにも保存する。

import sharp from 'sharp';
import { existsSync, mkdirSync } from 'node:fs';

const OUT = 'public/art';
mkdirSync(OUT, { recursive: true });

/** シートごとの設定。names は左上から右へ、行ごとに。null は使わないマス。 */
const SHEETS = [
  { src: 'assets-src/duck-mascot1.png', cols: 2, rows: 2, size: 512, fill: 0.98, names: ['duck-normal', 'duck-blink', 'duck-happy', 'duck-sad'] },
  // 部品は 1 つずつ大きさを合わせる。ただし顔の 2 枚（目を開けた／閉じた）は同じ縮尺にそろえる。
  { src: 'assets-src/tiles.png', cols: 3, rows: 2, size: 160, fill: 0.98, group: (n) => (n.startsWith('face') ? 'face' : n), names: ['rock', 'sand', 'target', 'face', 'face-happy', null] },
];

/** 外周とつながった明るい画素を透明にする。 */
function clearBackground(data, w, h, tol = 236) {
  const isBg = (i) => data[i * 4 + 3] === 0 || (data[i * 4] >= tol && data[i * 4 + 1] >= tol && data[i * 4 + 2] >= tol);
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = stack.pop();
    if (seen[i] || !isBg(i)) continue;
    seen[i] = 1;
    data[i * 4 + 3] = 0;
    const x = i % w;
    const y = (i / w) | 0;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (y > 0) stack.push(i - w);
    if (y < h - 1) stack.push(i + w);
  }
  // 縁のにじみ（白っぽい半端な画素）を半透明にして、白い縁取りが出ないようにする
  for (let i = 0; i < w * h; i++) {
    if (seen[i]) continue;
    const x = i % w;
    const y = (i / w) | 0;
    const nearBg = (x > 0 && seen[i - 1]) || (x < w - 1 && seen[i + 1]) || (y > 0 && seen[i - w]) || (y < h - 1 && seen[i + w]);
    if (!nearBg) continue;
    const lum = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
    if (lum > 200) data[i * 4 + 3] = Math.round(255 * (1 - (lum - 200) / 55) * 0.8);
  }
}

for (const sheet of SHEETS) {
  if (!existsSync(sheet.src)) {
    console.log(`${sheet.src} が無いので飛ばす`);
    continue;
  }
  const { data, info } = await sharp(sheet.src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  clearBackground(data, info.width, info.height);
  const cw = Math.floor(info.width / sheet.cols);
  const ch = Math.floor(info.height / sheet.rows);

  const parts = [];
  for (let i = 0; i < sheet.names.length; i++) {
    if (!sheet.names[i]) continue;
    const cell = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      .extract({ left: (i % sheet.cols) * cw, top: Math.floor(i / sheet.cols) * ch, width: cw, height: ch })
      .png()
      .toBuffer();
    const t = await sharp(cell).trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    parts.push({ name: sheet.names[i], data: t.data, w: t.info.width, h: t.info.height });
  }

  // 同じ組（group）の中で一番大きいものが余白を少し残して収まる倍率を共有する
  const groupOf = sheet.group ?? (() => 'all');
  const largest = (g) => Math.max(...parts.filter((q) => groupOf(q.name) === g).flatMap((q) => [q.w, q.h]));
  for (const p of parts) {
    const scale = (sheet.size * sheet.fill) / largest(groupOf(p.name));
    const w = Math.max(1, Math.round(p.w * scale));
    const h = Math.max(1, Math.round(p.h * scale));
    const resized = await sharp(p.data).resize(w, h).toBuffer();
    await sharp({ create: { width: sheet.size, height: sheet.size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: resized, gravity: 'centre' }])
      .png({ compressionLevel: 9, palette: true, quality: 92 })
      .toFile(`${OUT}/${p.name}.png`);
    console.log(`${p.name.padEnd(12)} ${p.w}x${p.h} → ${w}x${h}`);
  }
}
