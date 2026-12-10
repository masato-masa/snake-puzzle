// アプリアイコンとスプラッシュの元画像を作る（assets/ に出力）。
// そのあと `capacitor-assets generate` が iOS / Android の全サイズを作る（npm run icons）。
//
// 先に、カルガモのヒナ（public/art/duck/green-head.png）を水色の地に載せて
// Web 用のアイコン（public/icon-512.png・icon-192.png・apple-touch-icon.png）を作る。
// App Store のアイコンは「透明なし・角丸なし」が条件なので、flatten で不透明にする。

import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = 'public/icon-512.png';
mkdirSync('assets', { recursive: true });

const BG = { r: 0xbf, g: 0xe3, b: 0xf2 };
const mascot = await sharp('public/art/duck/green-head.png').resize(440, 440).toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 3, background: BG } })
  .composite([{ input: mascot, gravity: 'center' }])
  .png()
  .toFile(SRC);
await sharp(SRC).resize(192, 192).toFile('public/icon-192.png');
await sharp(SRC).resize(180, 180).toFile('public/apple-touch-icon.png');

// 背景色は元画像の左上から取る（アイコンとスプラッシュの地色を一致させる）
const { data } = await sharp(SRC).extract({ left: 4, top: 4, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
const bg = { r: data[0], g: data[1], b: data[2] };
console.log('背景色', bg);

const icon = await sharp(SRC).resize(1024, 1024, { kernel: 'lanczos3' }).flatten({ background: bg }).removeAlpha().png().toBuffer();
await sharp(icon).toFile('assets/icon-only.png');

// スプラッシュ: 無地の地色の中央に猫（画面の短辺の約 1/3）
const cat = await sharp(SRC).resize(900, 900, { kernel: 'lanczos3' }).flatten({ background: bg }).png().toBuffer();
for (const name of ['splash', 'splash-dark']) {
  await sharp({ create: { width: 2732, height: 2732, channels: 3, background: bg } })
    .composite([{ input: cat, gravity: 'center' }])
    .png()
    .toFile(`assets/${name}.png`);
}
