import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { closedGateCells, posKey, type Dir, type Level, type Pos, type Snake } from '../engine';
import { colorForGroup, gateGroups, skinFor, warpPairs } from '../levels/colors';
import type { GameState } from '../core/game';
import { TILE } from './art';

// 盤面。SVG に 1 マス = 1 単位で描く（盤の大きさはステージごとに違うので viewBox で合わせる）。
//
// ヘビは「丸い体節＋つなぎ」を、輪郭 → 本体 の 2 回に分けて描く（体節ごとに輪郭を描くと継ぎ目が出る）。
// 動くときは「旧尻尾 → 旧頭 → 頭が通ったマス」という道すじの上を、各体節が 1 マスずつ進む。
// 始点と終点だけを補間すると曲がり角を斜めに突っ切るので、必ず道すじに沿わせる。

const GAP = 0.06;
const BODY_R = 0.36;
const OUTLINE = 0.06;

/** 進んだマス数に応じた時間。1 マスはきびきび、長い滑走はやや長め（旧版と同じ値）。 */
export const moveDurationFor = (steps: number): number => Math.min(430, 100 + 58 * Math.max(1, steps));

type Pt = { x: number; y: number };
const center = (p: Pos): Pt => ({ x: p.c + 0.5, y: p.r + 0.5 });

/** 道すじ（マスの並び）の上の、小数の位置 f にある点。 */
function along(track: Pos[], f: number): Pt {
  const i = Math.max(0, Math.min(track.length - 1, Math.floor(f)));
  const j = Math.min(track.length - 1, i + 1);
  const t = Math.max(0, Math.min(1, f - i));
  const a = center(track[i]);
  const b = center(track[j]);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 2.2);

interface Anim {
  snakeId: string;
  track: Pos[];
  len: number;
  steps: number;
  start: number;
  ms: number;
  token: number;
}

interface BoardProps {
  state: GameState;
  onSwipe: (snakeId: string, dir: Dir) => void;
  /** 動きが止まったとき（クリア演出の合図に使う）。 */
  onSettled?: () => void;
}

export function Board({ state, onSwipe, onSettled }: BoardProps) {
  const level = state.stage.level;
  const snakes = state.game.snakes;
  const won = state.status === 'won';

  // ---- 移動アニメーション ----
  const [anim, setAnim] = useState<Anim | null>(null);
  const [now, setNow] = useState(0);
  const lastToken = useRef(0);

  useEffect(() => {
    const s = state.slide;
    if (!s || s.token === lastToken.current) {
      if (!s) setAnim(null);
      return;
    }
    lastToken.current = s.token;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setAnim({
      snakeId: s.snakeId,
      track: [...s.from].reverse().concat(s.path),
      len: s.from.length,
      steps: s.path.length,
      start: performance.now(),
      ms: reduce ? 1 : moveDurationFor(s.path.length),
      token: s.token,
    });
  }, [state.slide]);

  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  useEffect(() => {
    if (!anim) return;
    let raf = 0;
    const tick = () => {
      const t = performance.now();
      setNow(t);
      if (t - anim.start < anim.ms) raf = requestAnimationFrame(tick);
      else {
        setAnim(null);
        settledRef.current?.();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [anim]);

  /** 各ヘビの体節の位置（アニメーション中は道すじの途中）。 */
  const points = (snake: Snake): Pt[] => {
    if (anim && anim.snakeId === snake.id) {
      const p = easeOut(Math.min(1, (now - anim.start) / anim.ms)) * anim.steps;
      return Array.from({ length: anim.len }, (_, i) => along(anim.track, anim.len - 1 - i + p));
    }
    return snake.body.map(center);
  };

  // ---- スワイプ ----
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; fired: boolean; cell: number } | null>(null);

  const cellAt = (clientX: number, clientY: number): { p: Pt; cell: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const cell = r.width / level.cols;
    return { p: { x: (clientX - r.left) / cell, y: (clientY - r.top) / cell }, cell };
  };

  /** 触ったマスにいるヘビ。いなければ一番近いヘビ（1.3 マス以内）。 */
  const pickSnake = (p: Pt): string | null => {
    const r = Math.floor(p.y);
    const c = Math.floor(p.x);
    for (const s of snakes) if (s.body.some((b) => b.r === r && b.c === c)) return s.id;
    let best: string | null = null;
    let bestD = 1.3;
    for (const s of snakes) {
      for (const b of s.body) {
        const d = Math.hypot(b.c + 0.5 - p.x, b.r + 0.5 - p.y);
        if (d < bestD) {
          bestD = d;
          best = s.id;
        }
      }
    }
    return best;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (won) return;
    const hit = cellAt(e.clientX, e.clientY);
    if (!hit) return;
    const id = pickSnake(hit.p);
    if (!id) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { id, x: e.clientX, y: e.clientY, fired: false, cell: hit.cell };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.fired) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const threshold = Math.max(14, d.cell * 0.35);
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    d.fired = true;
    onSwipe(d.id, dir);
  };

  const onPointerUp = () => {
    drag.current = null;
  };

  const style = { '--cols': level.cols, '--rows': level.rows } as React.CSSProperties;

  return (
    <div className="board" data-won={won} style={style}>
      <svg
        ref={svgRef}
        className="board-svg"
        viewBox={`0 0 ${level.cols} ${level.rows}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <Tiles level={level} snakes={snakes} won={won} />
        {snakes.map((s) => (
          <SnakeShape
            key={s.id}
            snake={s}
            pts={points(s)}
            happy={won}
            bump={state.bump?.snakeId === s.id ? state.bump.token : 0}
            hinted={state.hint?.snakeId === s.id}
          />
        ))}
        {state.hint && !anim && <HintArrow snakes={snakes} snakeId={state.hint.snakeId} dir={state.hint.dir} />}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- 床とギミック

const Tiles = memo(function Tiles({ level, snakes, won }: { level: Level; snakes: Snake[]; won: boolean }) {
  const closed = closedGateCells(level, snakes);
  const occupied = new Set(snakes.flatMap((s) => s.body.map(posKey)));
  const walls = new Set(level.walls.map(posKey));
  const s = 1 - GAP * 2;

  const floor = [];
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (walls.has(`${r},${c}`)) continue;
      floor.push(<rect key={`f${r},${c}`} className="tile-floor" x={c + GAP} y={r + GAP} width={s} height={s} rx={0.14} />);
    }
  }

  return (
    <g>
      {floor}
      {level.targets.map((t, i) => {
        const on = occupied.has(posKey(t.pos));
        return (
          <g key={`t${i}`} className="tile-target" data-on={on} style={{ animationDelay: won ? `${(t.pos.r + t.pos.c) * 60}ms` : undefined }}>
            <rect x={t.pos.c + GAP} y={t.pos.r + GAP} width={s} height={s} rx={0.14} />
            <image href={TILE.target} x={t.pos.c + 0.2} y={t.pos.r + 0.2} width={0.6} height={0.6} />
          </g>
        );
      })}
      {(level.sands ?? []).map((p) => (
        <image key={`s${posKey(p)}`} className="tile-img" href={TILE.sand} x={p.c + GAP} y={p.r + GAP} width={s} height={s} />
      ))}
      {(level.switches ?? []).map((sw) => {
        const col = colorForGroup(sw.group, gateGroups);
        const pressed = occupied.has(posKey(sw.pos));
        return (
          <g key={`w${posKey(sw.pos)}`}>
            <circle cx={sw.pos.c + 0.5} cy={sw.pos.r + 0.5} r={0.3} fill={col.dark} />
            <circle cx={sw.pos.c + 0.5} cy={sw.pos.r + (pressed ? 0.5 : 0.44)} r={0.25} fill={col.main} />
          </g>
        );
      })}
      {(level.gates ?? []).map((g) => {
        const col = colorForGroup(g.group, gateGroups);
        const isClosed = closed.has(posKey(g.pos));
        const x = g.pos.c + GAP;
        const y = g.pos.r + GAP;
        return isClosed ? (
          <g key={`g${posKey(g.pos)}`}>
            <rect x={x} y={y} width={s} height={s} rx={0.14} fill={col.main} />
            {[0.28, 0.5, 0.72].map((f) => (
              <rect key={f} x={g.pos.c + f - 0.05} y={y + 0.1} width={0.1} height={s - 0.2} rx={0.05} fill={col.dark} />
            ))}
          </g>
        ) : (
          <rect key={`g${posKey(g.pos)}`} x={x + 0.04} y={y + 0.04} width={s - 0.08} height={s - 0.08} rx={0.12} fill="none" stroke={col.main} strokeWidth={0.07} strokeDasharray="0.12 0.1" />
        );
      })}
      {(level.warps ?? []).map((w, i) => {
        const col = warpPairs[i % warpPairs.length];
        return [w.a, w.b].map((p) => (
          <g key={`h${posKey(p)}`}>
            <circle cx={p.c + 0.5} cy={p.r + 0.5} r={0.36} fill={col.main} />
            <circle cx={p.c + 0.5} cy={p.r + 0.5} r={0.24} fill={col.dark} />
            <circle cx={p.c + 0.5} cy={p.r + 0.5} r={0.12} fill="#1b1020" />
          </g>
        ));
      })}
      {level.walls.map((p) => (
        <image key={`r${posKey(p)}`} className="tile-img" href={TILE.rock} x={p.c + 0.02} y={p.r + 0.02} width={0.96} height={0.96} />
      ))}
    </g>
  );
});

// ---------------------------------------------------------------- ヘビ

const facingOf = (pts: Pt[]): Dir => {
  if (pts.length < 2) return 'down';
  const dx = pts[0].x - pts[1].x;
  const dy = pts[0].y - pts[1].y;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
};

const ROT: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 };
/** 顔の絵は「下向きに進む頭」（舌が下）で描いてあるので、向きに合わせて回す。 */
const FACE_ROT: Record<Dir, number> = { down: 0, left: 90, up: 180, right: 270 };

function SnakeShape({ snake, pts, happy, bump, hinted }: { snake: Snake; pts: Pt[]; happy: boolean; bump: number; hinted: boolean }) {
  const skin = skinFor(snake.color);
  const head = pts[0];
  const facing = facingOf(pts);

  const links = useMemo(() => pts.slice(1).map((p, i) => [pts[i], p] as const), [pts]);
  const pathD = (pairs: readonly (readonly [Pt, Pt])[]) => pairs.map(([a, b]) => `M${a.x} ${a.y}L${b.x} ${b.y}`).join('');

  return (
    <g className="snake" data-hinted={hinted}>
      <g key={bump} className={bump ? 'snake-bump' : undefined} style={{ transformOrigin: `${head.x}px ${head.y}px` }}>
        {/* 1 回目: 輪郭 */}
        <g fill={skin.dark}>
          <path d={pathD(links)} stroke={skin.dark} strokeWidth={(BODY_R + OUTLINE) * 2} strokeLinecap="round" fill="none" />
          {pts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={BODY_R + OUTLINE + (i === 0 ? 0.04 : 0)} />
          ))}
        </g>
        {/* 2 回目: 本体 */}
        <g fill={skin.body}>
          <path d={pathD(links)} stroke={skin.body} strokeWidth={BODY_R * 2} strokeLinecap="round" fill="none" />
          {pts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={BODY_R + (i === 0 ? 0.04 : 0)} />
          ))}
        </g>
        {/* 背中の模様 */}
        <g fill={skin.light} opacity={0.75}>
          {pts.slice(1).map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={0.12} />
          ))}
        </g>
        <image
          href={happy ? TILE.faceHappy : TILE.face}
          x={head.x - 0.36}
          y={head.y - 0.36}
          width={0.72}
          height={0.72}
          transform={`rotate(${FACE_ROT[facing]} ${head.x} ${head.y})`}
        />
      </g>
    </g>
  );
}

function HintArrow({ snakes, snakeId, dir }: { snakes: Snake[]; snakeId: string; dir: Dir }) {
  const s = snakes.find((x) => x.id === snakeId);
  if (!s) return null;
  const h = center(s.body[0]);
  return (
    <g className="hint-arrow" transform={`translate(${h.x} ${h.y}) rotate(${ROT[dir]})`}>
      <path d="M0 -0.98 L0.3 -0.62 L0.12 -0.62 L0.12 -0.42 L-0.12 -0.42 L-0.12 -0.62 L-0.3 -0.62 Z" />
    </g>
  );
}
