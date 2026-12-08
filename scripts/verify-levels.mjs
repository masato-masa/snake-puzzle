// 全ステージをソルバーで検証する（ステージや engine を変えたら必ず走らせる）。
//
//   node scripts/verify-levels.mjs          # 本編 1〜100 と、むげん 101〜130
//   node scripts/verify-levels.mjs 300      # むげんを 300 面まで
//
// 本編: 定義が健全 / 解ける / parMoves が最少手数と一致 / difficulty が analyzeLevel の★と一致 /
//       品質監査（auditLevel）に指摘が無い（level.audit で理由つきの例外は許す）
// むげん: 解ける（生成器が解から作るので、ここは念のための検算）
import { register } from 'node:module';
register('./ts-loader.mjs', import.meta.url);

const upto = Number(process.argv[2] ?? 130);
const { LEVELS } = await import('../src/levels/levels.ts');
const { generateEndless } = await import('../src/levels/endless.ts');
const { validateLevel, solve, analyzeLevel, auditLevel } = await import('../src/engine/index.ts');

let bad = 0;
const fail = (msg) => {
  bad++;
  console.log('NG ' + msg);
};

console.log(`本編 ${LEVELS.length} 面`);
LEVELS.forEach((lv, i) => {
  const no = i + 1;
  const errs = validateLevel(lv);
  if (errs.length) fail(`${no} ${lv.id} 定義: ${errs.join(' / ')}`);
  const r = solve(lv, { maxMoves: 40, maxStates: 2_000_000 });
  if (!r.solved) return fail(`${no} ${lv.id} 解けない（exhausted=${r.exhausted}）`);
  if (lv.parMoves !== undefined && lv.parMoves !== r.minMoves)
    fail(`${no} ${lv.id} parMoves ${lv.parMoves} ≠ 最少 ${r.minMoves}`);
  const a = analyzeLevel(lv);
  if (lv.difficulty !== undefined && lv.difficulty !== a.stars)
    fail(`${no} ${lv.id} difficulty ${lv.difficulty} ≠ ★${a.stars}`);
  const issues = auditLevel(lv).issues ?? [];
  if (issues.length) fail(`${no} ${lv.id} 監査: ${issues.join(' / ')}`);
});

const t0 = performance.now();
let worst = 0;
for (let n = LEVELS.length + 1; n <= upto; n++) {
  const t = performance.now();
  const e = generateEndless(n);
  worst = Math.max(worst, performance.now() - t);
  const r = solve(e.level, { maxMoves: 40, maxStates: 2_000_000 });
  if (!r.solved) fail(`むげん ${n} 解けない`);
}
if (upto > LEVELS.length)
  console.log(`むげん ${LEVELS.length + 1}〜${upto}: ${(performance.now() - t0).toFixed(0)}ms（生成の最悪 ${worst.toFixed(0)}ms）`);

console.log(bad === 0 ? 'すべて合格' : `不合格 ${bad} 件`);
process.exit(bad ? 1 : 0);
