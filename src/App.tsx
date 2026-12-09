import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  covered,
  createGameFrom,
  hint,
  reset,
  swipe,
  targetTotal,
  undo,
  type GameState,
  type StepResult,
} from './core/game';
import type { Dir } from './engine';
import { rankAfterClear } from './core/rank';
import { peekStage, prefetchStage, requestStage } from './core/stageClient';
import { maybeShowInterstitial } from './native/ads';
import { sfx } from './core/sfx';
import { createHintGate, hintBadgeValue } from './ui/shared/hint-quota';
import { Board } from './ui/Board';
import { Cat } from './ui/Cat';
import { TILE } from './ui/art';
import { Confetti } from './ui/Confetti';
import { Home } from './ui/Home';
import { DevSheet, HelpSheet, LevelSheet, Overlay, ReportSheet, SettingsSheet } from './ui/Sheets';
import { Survey } from './ui/Survey';
import {
  addSurvey,
  endAttempt,
  recordEvent,
  shouldAskSurvey,
  startAttempt,
} from './core/playlog';
import {
  BackIcon,
  GearIcon,
  HelpIcon,
  HintToolIcon,
  PawIcon,
  ResetToolIcon,
  UndoToolIcon,
} from './ui/icons';

const STORAGE_KEY = 'snake-puzzle.maxLevel';

/**
 * クリア済みの次のレベル。「つづきから」の行き先であり、
 * レベル一覧に「1 〜 ここまで」を並べる上限でもある。
 *
 * 上がるのはクリアしたときだけ。一覧から先の面へ飛んだだけでは上がらない
 * （遊んでいない面をクリア済みとして記録してしまうため）。
 */
function loadMaxLevel(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const v = raw ? Number.parseInt(raw, 10) : 1;
    return Number.isFinite(v) && v >= 1 ? v : 1;
  } catch {
    // プライベートモードなどで localStorage が使えないことがある。
    // 遊べなくなる話ではないので黙って既定値に戻す。
    return 1;
  }
}

function saveMaxLevel(v: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(v));
  } catch {
    /* 保存できなくても続行する */
  }
}

const hintGate = createHintGate('snake-puzzle');

/** ?level=12 のように指定すると、ホームを飛ばしてその面から始まる。動作確認用。 */
function levelFromQuery(): number | null {
  const raw = new URLSearchParams(window.location.search).get('level');
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/**
 * クリアしてからポップアップを出すまでの時間。この間は盤面の演出を見せる。
 * 最後の 1 手の滑走（最長 0.43 秒）が終わってから数える。
 *
 *   0.00s  クリア音 / 光るマスが順にきらめく / ヘビが笑顔になる
 *   1.00s  紙吹雪が降り始める
 *   1.40s  盤面全体が弾む
 *   2.40s  ここ（クリアポップアップ）
 */
const WIN_CELEBRATION_MS = 2400;

/** 動きを減らす設定なら演出を待たせない。見せるものがほとんど無いため。 */
function celebrationMs(): number {
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 400;
  } catch {
    /* 判定できなければ通常どおり */
  }
  return WIN_CELEBRATION_MS;
}

type Screen = 'home' | 'play';
type Sheet = 'none' | 'help' | 'levels' | 'settings' | 'dev' | 'report';

export default function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [screen, setScreen] = useState<Screen>(() => (levelFromQuery() ? 'play' : 'home'));
  const [loading, setLoading] = useState(false);
  const [maxLevel, setMaxLevel] = useState(() => Math.max(loadMaxLevel(), levelFromQuery() ?? 1));
  const [sheet, setSheet] = useState<Sheet>('none');
  const [muted, setMutedState] = useState(() => sfx.isMuted());
  const [bgmOn, setBgmOnState] = useState(() => sfx.isBgmOn());
  /** クリア直後、盤面の演出を見せている間だけ true。この間はポップアップを出さない。 */
  const [celebrating, setCelebrating] = useState(false);
  /** クリア直後に感想を聞くか（playlog が間隔を決める） */
  const [askSurvey, setAskSurvey] = useState(false);
  const celebrateTimer = useRef(0);
  /** 最後の 1 手が滑り終わったか。クリア演出はここから始める。 */
  const [settled, setSettled] = useState(true);

  const goToLevel = useCallback((level: number) => {
    setSheet('none');
    setScreen('play');
    // 一覧にいま遊んでいる面が並ぶよう画面上の上限は上げるが、保存はしない。
    // 記録が増えるのはクリアしたときだけ（下の useEffect）。
    setMaxLevel((m) => Math.max(m, level));

    setAskSurvey(false);
    const start = (game: GameState) => {
      startAttempt(game.level, game.stage.stars);
      setState(game);
      setSettled(true);
      setLoading(false);
      // 101 面以降は生成するので、次の面を裏で先に作っておく。
      prefetchStage(level + 1);
    };

    // 本編（1〜100）と作り終えた面は待たせない
    const ready = peekStage(level);
    if (ready) {
      start(createGameFrom(ready));
      return;
    }

    // 生成は別スレッドで走るので、待っている間も画面は動く
    setLoading(true);
    void requestStage(level).then((stage) => start(createGameFrom(stage)));
  }, []);

  // ?level= が付いていれば、その面から直接始める。
  useEffect(() => {
    const q = levelFromQuery();
    if (q) goToLevel(q);
  }, [goToLevel]);

  // クリアしていない間は必ず閉じておく（やり直し・別レベルへ移動・ホームへ戻る）。
  useEffect(() => {
    if (state?.status !== 'won') {
      window.clearTimeout(celebrateTimer.current);
      setCelebrating(false);
    }
  }, [state?.status, state?.level]);

  // クリアした瞬間に記録する。ここを「つぎへ」を押したときにすると、
  // クリア画面のままブラウザを閉じたぶんが丸ごと消える。
  useEffect(() => {
    if (!state || state.status !== 'won') return;
    hintGate.forget(state.level);
    const next = state.level + 1;
    if (next <= maxLevel) return;
    saveMaxLevel(next);
    setMaxLevel(next);
  }, [state, maxLevel]);

  // ホームを見ている間に「つづきから」の面を作っておく。ここで先に作れていれば、
  // ボタンを押した瞬間に盤面が出る（起動直後のローディングが消える）。
  useEffect(() => {
    if (screen === 'home') prefetchStage(maxLevel);
  }, [screen, maxLevel]);

  // タブを閉じる・アプリを切り替えるときも、解けていなければ「離れた」として残す。
  useEffect(() => {
    const onHide = () => endAttempt('left');
    window.addEventListener('pagehide', onHide);
    return () => window.removeEventListener('pagehide', onHide);
  }, []);

  /** 状態の更新と、その手に応じた音・触覚をまとめて扱う唯一の入り口。 */
  const apply = useCallback((result: StepResult) => {
    setState(result.state);

    switch (result.effect) {
      case 'move':
        recordEvent('move');
        setSettled(false);
        sfx.cross(0);
        break;
      case 'cover':
        recordEvent('move');
        setSettled(false);
        sfx.cat(Math.max(0, covered(result.state) - 1));
        break;
      case 'reject':
        recordEvent('reject');
        sfx.conflict();
        break;
      case 'stuck':
        sfx.conflict();
        setNotice('この形からはクリアできません。1 手戻してみよう');
        break;
      case 'hint':
        sfx.select();
        break;
      case 'win':
        recordEvent('move');
        endAttempt('won');
        setAskSurvey(shouldAskSurvey());
        setSettled(false);
        break;
      default:
        break;
    }
  }, []);

  // 最後の 1 手が滑り終わってからクリアの演出に入る。
  const onSettled = useCallback(() => setSettled(true), []);
  const wonNow = state?.status === 'won';
  useEffect(() => {
    if (!wonNow || !settled) return;
    window.setTimeout(() => sfx.win(), 60);
    // 盤面の演出を見せている間はポップアップを出さない。
    setCelebrating(true);
    window.clearTimeout(celebrateTimer.current);
    celebrateTimer.current = window.setTimeout(() => setCelebrating(false), celebrationMs());
  }, [wonNow, settled]);

  const live = useRef<GameState | null>(state);
  live.current = state;
  // ヒントは 1 ステージ 3 回まで無料。以降は広告（アプリ版のみ。Web 版は無制限）。
  const hintLeft = useSyncExternalStore(hintGate.subscribe, () => hintGate.left(state?.level ?? 0));

  const handleSwipe = useCallback(
    (snakeId: string, dir: Dir) => {
      sfx.unlock();
      const before = live.current;
      if (!before) return;
      const result = swipe(before, snakeId, dir);
      live.current = result.state;
      apply(result);
    },
    [apply],
  );

  // 「もう解けない」などの一言。少しで消える。
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const doUndo = useCallback(() => {
    if (live.current && live.current.game.history.length > 0) recordEvent('undo');
    setState((s) => {
      if (!s || s.game.history.length === 0) return s;
      sfx.undo();
      return undo(s);
    });
    setSettled(true);
  }, []);

  const doReset = useCallback(() => {
    recordEvent('reset');
    sfx.erase();
    setState((s) => (s ? reset(s) : s));
    setSettled(true);
  }, []);

  const doHint = useCallback(async () => {
    if (!state || state.status !== 'playing') return;
    if (!(await hintGate.request(state.level))) return;
    // 広告を見ている間に盤面が変わっていないか見てから出す（最新の状態で計算する）
    const cur = live.current;
    if (!cur || cur.level !== state.level || cur.status !== 'playing') return;
    recordEvent('hint');
    apply(hint(cur));
  }, [apply, state]);

  const goHome = useCallback(() => {
    endAttempt('left');
    setSheet('none');
    setScreen('home');
  }, []);

  const clearProgress = useCallback(() => {
    if (!window.confirm('記録をすべて消しますか？')) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* 消せなくても画面上は 1 に戻す */
    }
    setMaxLevel(1);
    setState(null);
    setSheet('none');
    setScreen('home');
  }, []);

  const toggleMute = useCallback(() => {
    setMutedState((m) => {
      const next = !m;
      sfx.setMuted(next);
      // 音を戻した合図として 1 音鳴らす。無音のまま戻ると効いたか分からない。
      if (!next) {
        sfx.unlock();
        sfx.cat(0);
      }
      return next;
    });
  }, []);

  const toggleBgm = useCallback(() => {
    setBgmOnState((on) => {
      sfx.setBgmOn(!on);
      return !on;
    });
  }, []);

  /**
   * ホームとプレイのどちらからも同じ形で出すシート。
   *
   * AnimatePresence は子を React.Children で数えるので、ここを Fragment で
   * まとめて渡すと中身が見えず、シートが一切出なくなる。配列で返して
   * それぞれに key を持たせる。
   */
  const commonSheets = [
    sheet === 'help' && <HelpSheet key="help" onClose={() => setSheet('none')} />,
    sheet === 'settings' && (
      <SettingsSheet
        key="settings"
        muted={muted}
        onToggleMute={toggleMute}
        bgmOn={bgmOn}
        onToggleBgm={toggleBgm}
        onClose={() => setSheet('none')}
      />
    ),
  ];

  if (screen === 'home') {
    return (
      <div className="app app-home">
        <Home
          maxLevel={maxLevel}
          onResume={() => goToLevel(maxLevel)}
          onOpenLevels={() => setSheet('levels')}
          onOpenSettings={() => setSheet('settings')}
          onOpenDev={() => setSheet('dev')}
        />

        <AnimatePresence>
          {commonSheets}
          {sheet === 'levels' && (
            <LevelSheet max={maxLevel} onPick={goToLevel} onClose={() => setSheet('none')} />
          )}
          {sheet === 'dev' && (
            <DevSheet
              maxLevel={maxLevel}
              onJump={goToLevel}
              onOpenReport={() => setSheet('report')}
              onClearProgress={clearProgress}
              onClose={() => setSheet('none')}
            />
          )}
          {sheet === 'report' && <ReportSheet onClose={() => setSheet('dev')} />}
        </AnimatePresence>
      </div>
    );
  }

  if (loading || !state) return <LoadingScreen />;

  // 進み具合は覆った光るマスの数。
  const placed = covered(state);
  const needed = targetTotal(state);
  const band = Math.max(1, Math.min(5, state.stage.stars));
  const moves = state.game.moves;
  const rank = rankAfterClear(state.level);

  return (
    <div className="app">
      {/* 行 1 はナビゲーションだけ。カウントと難易度は必ず行 2 に置く。 */}
      <header className="header">
        <div className="header-row">
          <div className="header-left">
            <button className="icon-btn" type="button" onClick={goHome} aria-label="ホームへ戻る">
              <BackIcon />
            </button>
          </div>

          <h1 className="title">ステージ {state.level}</h1>

          {/* 並びは ? が左、設定が右。4 つのゲームで同じにしてある。 */}
          <div className="header-actions">
            <button
              className="icon-btn"
              type="button"
              data-sfx="open"
              onClick={() => setSheet('help')}
              aria-label="遊び方"
            >
              <HelpIcon />
            </button>
            <button
              className="icon-btn"
              type="button"
              data-sfx="open"
              onClick={() => setSheet('settings')}
              aria-label="設定"
            >
              <GearIcon />
            </button>
          </div>
        </div>

        <div className="status-bar">
          <span className="stat">
            <img className="stat-cat" src={TILE.target} alt="" draggable={false} />
            <span className="stat-num stat-now">{placed}</span>
            <span className="stat-slash">/</span>
            <span className="stat-num stat-total">{needed}</span>
          </span>

          <span className="stat" aria-label={`手数 ${moves}`}>
            <span className="stat-label">手数</span>
            <span className="stat-num">{moves}</span>
          </span>

          <span className="stat" aria-label={`難易度 ${band} / 5`}>
            <span className="stat-label">難易度</span>
            {/* 素点は読み上げ（aria-label）だけに残す。画面には肉球だけ出して見やすくする。 */}
            <span className="difficulty">
              <span className="difficulty-paws">
                {[1, 2, 3, 4, 5].map((i) => (
                  <PawIcon key={i} filled={i <= band} />
                ))}
              </span>
            </span>
          </span>
        </div>
      </header>

      <main className="play">
        <Board state={state} onSwipe={handleSwipe} onSettled={onSettled} />
        <p className="notice" aria-live="polite">{notice ?? ''}</p>

        <footer className="footer">
          <button
            className="tool"
            type="button"
            data-sfx="off"
            onClick={doUndo}
            disabled={state.game.history.length === 0 || state.status !== 'playing'}
            aria-label="ひとつ戻す"
          >
            <UndoToolIcon />
          </button>
          <button className="tool" type="button" data-sfx="off" onClick={doReset} aria-label="やり直す">
            <ResetToolIcon />
          </button>
          <button
            className="tool"
            type="button"
            data-sfx="off"
            onClick={() => void doHint()}
            disabled={state.status !== 'playing'}
            aria-label="ヒント"
            data-hint-left={hintBadgeValue(hintLeft)}
          >
            <HintToolIcon />
          </button>
        </footer>
      </main>

      {state.status === 'won' && settled && <Confetti />}

      <AnimatePresence>
        {commonSheets}
        {sheet === 'levels' && (
          <LevelSheet
            current={state.level}
            max={maxLevel}
            onPick={goToLevel}
            onClose={() => setSheet('none')}
          />
        )}

        {state.status === 'won' && settled && !celebrating && sheet === 'none' && (
          <Overlay key="won">
            <motion.div
              className="banner-card"
              initial={{ scale: 0.85, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            >
              <motion.div
                className="banner-cat"
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 0.4 }}
              >
                <Cat mood="happy" className="banner-cat-img" />
              </motion.div>

              <h2>クリア！</h2>
              <p>
                ステージ {state.level} 突破 · {moves} 手
                {state.stage.par !== null && moves <= state.stage.par ? '（最短）' : ''}
                {state.hintsUsed > 0 ? ` · ヒント ${state.hintsUsed} 回` : ''}
              </p>
              {/* 進み具合の節目。10 面ごとに段が上がる（ND-5） */}
              {rank.rankedUp ? (
                <p className="banner-rank banner-rank-up">へび段 {rank.rank} に上がった！</p>
              ) : (
                <p className="banner-rank">
                  へび段 {rank.rank} · 次の段まであと {rank.toNext} 面
                </p>
              )}
              {askSurvey && (
                <Survey
                  onDone={(answers) => {
                    addSurvey({
                      level: state.level,
                      difficulty: state.stage.stars,
                      at: Date.now(),
                      ...answers,
                    });
                    setAskSurvey(false);
                  }}
                  onSkip={() => setAskSurvey(false)}
                />
              )}
              <button
                className="sheet-btn"
                type="button"
                data-sfx="select"
                onClick={() => {
                  maybeShowInterstitial(state.level);
                  goToLevel(state.level + 1);
                }}
              >
                次へ
              </button>
              <button className="sheet-link" type="button" onClick={goHome}>
                ホームへ
              </button>
            </motion.div>
          </Overlay>
        )}
      </AnimatePresence>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div className="app loading">
      <motion.div
        className="loading-cat"
        animate={{ y: [0, -12, 0] }}
        transition={{ duration: 0.85, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Cat mood="idle" className="loading-cat-img" />
      </motion.div>
      <p className="loading-text">準備中…</p>
    </div>
  );
}
