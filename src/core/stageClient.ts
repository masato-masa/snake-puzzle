// 盤面の窓口（にゃんどくの puzzleClient と同じ役割）。
// 本編（1〜100）はその場で返す。101 面以降は Worker で作り、作った面は覚えておく。
// Worker が使えない・失敗したときは同じスレッドで作る（遅いだけで必ず出る）。

import { buildStage, MAIN_STAGES, type Stage } from './stages';

const cache = new Map<number, Stage>();
const pending = new Map<number, Promise<Stage>>();

let worker: Worker | null = null;
let workerBroken = false;
let seq = 0;
const waiters = new Map<number, { resolve: (s: Stage) => void; reject: (e: unknown) => void }>();

function getWorker(): Worker | null {
  if (workerBroken || typeof Worker === 'undefined') return null;
  if (!worker) {
    try {
      worker = new Worker(new URL('./stageWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ id: number; stage?: Stage; error?: string }>) => {
        const w = waiters.get(e.data.id);
        if (!w) return;
        waiters.delete(e.data.id);
        if (e.data.stage) w.resolve(e.data.stage);
        else w.reject(new Error(e.data.error));
      };
      worker.onerror = () => {
        workerBroken = true;
        for (const w of waiters.values()) w.reject(new Error('worker'));
        waiters.clear();
      };
    } catch {
      workerBroken = true;
      return null;
    }
  }
  return worker;
}

function viaWorker(no: number): Promise<Stage> {
  const w = getWorker();
  if (!w) return Promise.resolve().then(() => buildStage(no));
  const id = ++seq;
  return new Promise<Stage>((resolve, reject) => {
    waiters.set(id, { resolve, reject });
    w.postMessage({ id, no });
  }).catch(() => buildStage(no));
}

/** すでに出来ている面。無ければ null（本編は常にある）。 */
export function peekStage(no: number): Stage | null {
  if (no <= MAIN_STAGES) return buildStage(no);
  return cache.get(no) ?? null;
}

export function requestStage(no: number): Promise<Stage> {
  const ready = peekStage(no);
  if (ready) return Promise.resolve(ready);
  let p = pending.get(no);
  if (!p) {
    p = viaWorker(no).then((s) => {
      cache.set(no, s);
      pending.delete(no);
      return s;
    });
    pending.set(no, p);
  }
  return p;
}

/** プレイ中に次の面を作っておく。 */
export function prefetchStage(no: number): void {
  if (no > MAIN_STAGES) void requestStage(no);
}
