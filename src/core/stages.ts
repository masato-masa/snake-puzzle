// ステージ番号 → 盤面。
//
//   1〜100   旧ヘビパズルの本編（src/levels/levels.ts。手筋順に手で作った面）
//   101〜    旧ヘビパズルの「むげん」生成器（src/levels/endless.ts）。番号から決定的に作る
//
// にゃんどくと同じく、ステージ番号だけで進む（章・ワールドの区切りは使わない）。

import { analyzeLevel, type Level } from '../engine';
import { LEVELS } from '../levels/levels';
import { generateEndless } from '../levels/endless';

export const MAIN_STAGES = LEVELS.length;

export interface Stage {
  no: number;
  level: Level;
  /** ★1〜5（本編は定義の値、むげんは analyzeLevel の値）。 */
  stars: number;
  /** 最少手数（ソルバー）。 */
  par: number | null;
}

/** 番号から盤面を作る。本編は即座、むげんは 0.01〜1.5 秒（Worker で呼ぶ）。 */
export function buildStage(no: number): Stage {
  if (no <= MAIN_STAGES) {
    const level = LEVELS[no - 1];
    return { no, level, stars: level.difficulty ?? 1, par: level.parMoves ?? null };
  }
  const e = generateEndless(no);
  const a = e.analysis ?? analyzeLevel(e.level);
  return { no, level: e.level, stars: a.stars, par: a.minMoves ?? e.level.parMoves ?? null };
}
