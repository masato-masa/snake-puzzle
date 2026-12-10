// slice-art.mjs が出した duck-*.png（512×512）の上下の透明部分を落として 512×256（2:1）にする。
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
for (const n of ['normal', 'blink', 'happy', 'sad']) {
  const f = `public/art/duck-${n}.png`;
  const b = await sharp(f).extract({ left: 0, top: 128, width: 512, height: 256 }).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(f, b);
}
