// プレイ中の状態（にゃんどくの game.ts と同じ役割）。ルールそのものは src/engine にある。
//
// 1 手 = ヘビを 1 匹えらんで上下左右にスワイプ。頭はぶつかるまで滑り、体は頭の通った道をなぞる。
// 全部の光るマスをヘビの体で覆えばクリア。

import {
  coveredTargetCount,
  createGameState,
  isCleared,
  move as engineMove,
  reset as engineReset,
  solve,
  undo as engineUndo,
  type Dir,
  type GameState as EngineState,
  type Level,
  type Move,
  type Pos,
} from '../engine';
import type { Stage } from './stages';

export interface Slide {
  snakeId: string;
  /** 動く前の体（頭が先頭）。 */
  from: Pos[];
  /** 頭が通ったマス。 */
  path: Pos[];
  /** 同じ手を区別するための番号（アニメーションの再生に使う）。 */
  token: number;
}

export interface GameState {
  level: number;
  stage: Stage;
  game: EngineState;
  status: 'playing' | 'won';
  hintsUsed: number;
  /** 直前の 1 手（盤面がこれに沿ってヘビを動かす）。戻す・やり直しでは null。 */
  slide: Slide | null;
  /** ヒントで見せている手。次に動かしたら消える。 */
  hint: Move | null;
  /** 動けない向きに弾かれたヘビ（ぷるんと震わせる）。 */
  bump: { snakeId: string; token: number } | null;
}

export type Effect = 'move' | 'cover' | 'reject' | 'win' | 'stuck' | 'hint' | 'none';

export interface StepResult {
  state: GameState;
  effect: Effect;
}

let token = 0;

export function createGameFrom(stage: Stage): GameState {
  return {
    level: stage.no,
    stage,
    game: createGameState(stage.level),
    status: 'playing',
    hintsUsed: 0,
    slide: null,
    hint: null,
    bump: null,
  };
}

export function covered(state: GameState): number {
  return coveredTargetCount(state.game);
}

export function targetTotal(state: GameState): number {
  return state.stage.level.targets.length;
}

export function swipe(state: GameState, snakeId: string, dir: Dir): StepResult {
  if (state.status !== 'playing') return { state, effect: 'none' };
  const snake = state.game.snakes.find((s) => s.id === snakeId);
  if (!snake) return { state, effect: 'none' };
  const r = engineMove(state.game, snakeId, dir);
  if (!r.moved) {
    return { state: { ...state, bump: { snakeId, token: ++token } }, effect: 'reject' };
  }
  const before = coveredTargetCount(state.game);
  const won = isCleared(r.state);
  const next: GameState = {
    ...state,
    game: r.state,
    status: won ? 'won' : 'playing',
    slide: { snakeId, from: snake.body, path: r.path, token: ++token },
    hint: null,
    bump: null,
  };
  if (won) return { state: next, effect: 'win' };
  return { state: next, effect: coveredTargetCount(r.state) > before ? 'cover' : 'move' };
}

export function undo(state: GameState): GameState {
  if (state.game.history.length === 0) return state;
  return { ...state, game: engineUndo(state.game), status: 'playing', slide: null, hint: null, bump: null };
}

export function reset(state: GameState): GameState {
  return { ...state, game: engineReset(state.game), status: 'playing', slide: null, hint: null, bump: null };
}

/** 今の形からの最短手順の 1 手目を見せる。もう解けない形なら 'stuck'。 */
export function hint(state: GameState): StepResult {
  if (state.status !== 'playing') return { state, effect: 'none' };
  const probe: Level = { ...state.stage.level, snakes: state.game.snakes };
  const r = solve(probe, { maxMoves: 40, maxStates: 300_000 });
  if (!r.solved || !r.moves?.length) return { state: { ...state, hint: null }, effect: 'stuck' };
  return { state: { ...state, hint: r.moves[0], hintsUsed: state.hintsUsed + 1 }, effect: 'hint' };
}
