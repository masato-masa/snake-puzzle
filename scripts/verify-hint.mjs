// ヒント（正しい 1 手を 自動で 進める）の検算。本編 100 面で、はじめから / ランダムな手を 打った あとから
// ヒントだけで クリアまで 進めるか（途中で 解から 外れていたら 戻してから 進む）。
//   node scripts/verify-hint.mjs
import { register } from 'node:module';
register('./ts-loader.mjs', import.meta.url);

const { LEVELS } = await import('../src/levels/levels.ts');
const { createGameFrom, swipe, hint } = await import('../src/core/game.ts');

const DIRS = ['up', 'down', 'left', 'right'];
let bad = 0;
let hints = 0;
let seed = 12345;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const fail = (m) => { bad++; console.log('NG ' + m); };

LEVELS.forEach((level, i) => {
  for (const mode of ['fresh', 'wrong']) {
    let s = createGameFrom({ no: i + 1, level });
    if (mode === 'wrong') {
      for (let k = 0; k < 6; k++) {
        const sn = s.game.snakes[Math.floor(rnd() * s.game.snakes.length)];
        const r = swipe(s, sn.id, DIRS[Math.floor(rnd() * 4)]);
        if (r.effect !== 'reject' && r.effect !== 'none') s = r.state;
        if (s.status === 'won') break;
      }
    }
    let n = 0;
    while (s.status !== 'won' && n < 60) {
      const r = hint(s);
      if (r.effect === 'stuck' || r.effect === 'none') { fail(`${i + 1} ${mode} stuck`); break; }
      s = r.state;
      n++;
      hints++;
    }
    if (s.status !== 'won') fail(`${i + 1} ${mode} ヒントだけで クリアできない（${n} 回）`);
  }
});
console.log(`ヒント ${hints} 回 / 失敗 ${bad}`);
process.exit(bad ? 1 : 0);
