import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * 効果音と BGM（Web だけ）。
 *
 * 効果音は ElevenLabs で生成した録音（public/sfx/<名前>.wav）、BGM は Suno 有料プランで作った曲「Lilting Garden Path」（つなぎ目なしのループ加工済み）
 * （public/bgm/main.mp3）。ネイティブ版も同じ録音を expo-audio で鳴らす（効果音のみ。入切と BGM は Web だけ）。
 * 入切は「効果音」「BGM」を別々に localStorage に残す。?mute を付けて開くと両方鳴らさない（確認用）。
 */

import { setNativeBgm } from './bgm-native';
import { playNativeSfx } from './sfx-native';

/**
 * 効果音の名前。録音は 4 つ（move・blocked・clear・select）だけで、ほかは同じ録音を
 * 音程と音量だけ変えて使い回す（新しい音は作らない。低く伸びる音は使わない）。
 */
export type SfxName =
  | 'move'
  | 'blocked'
  | 'clear'
  | 'select'
  | 'tap'
  | 'back'
  | 'undo'
  | 'reset'
  | 'pick';

export type SfxFile = 'move' | 'blocked' | 'clear' | 'select';

/** gain は録音の RMS をそろえる倍率（node scripts/audit-sfx.mjs で測定）、rate は音程の倍率。 */
export const SFX: Record<SfxName, { file: SfxFile; gain: number; rate: number }> = {
  move: { file: 'move', gain: 0.6, rate: 1 },
  blocked: { file: 'blocked', gain: 0.32, rate: 1 },
  clear: { file: 'clear', gain: 0.52, rate: 1 },
  select: { file: 'select', gain: 0.37, rate: 1 },
  /** 押したとき一般（ボタン・シートを開く）。select より少し小さく高め。 */
  tap: { file: 'select', gain: 0.3, rate: 1.1 },
  /** もどる・閉じる。tap より少し低い。 */
  back: { file: 'select', gain: 0.3, rate: 0.9 },
  /** 1 手もどす。move を高く小さく（逆戻りの軽さ）。 */
  undo: { file: 'move', gain: 0.42, rate: 1.25 },
  /** やりなおす。select を低めに。 */
  reset: { file: 'select', gain: 0.34, rate: 0.82 },
  /** ステージを選んだ。select を高めに。 */
  pick: { file: 'select', gain: 0.37, rate: 1.2 },
};

const enabled = Platform.OS === 'web' && typeof window !== 'undefined';
/** ネイティブ版は expo-audio（効果音は sfx-native、BGM は bgm-native）。 */
const native = Platform.OS !== 'web';
const base = (Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
const forceMute = enabled && new URLSearchParams(window.location.search).has('mute');

const SFX_KEY = 'snake-puzzle:sfx';
const BGM_KEY = 'snake-puzzle:bgm';

function readFlag(key: string): boolean {
  if (!enabled || forceMute) return false;
  try {
    return window.localStorage.getItem(key) !== '0';
  } catch {
    return true;
  }
}

function writeFlag(key: string, value: boolean): void {
  if (native) {
    void AsyncStorage.setItem(key, value ? '1' : '0').catch(() => {});
    return;
  }
  try {
    window.localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // 保存できなくても、その場の入切は効いている
  }
}

let sfxOn = native ? true : readFlag(SFX_KEY);
let bgmOn = native ? true : readFlag(BGM_KEY);
const listeners = new Set<() => void>();

export const isSfxOn = () => sfxOn;
export const isBgmOn = () => bgmOn;

/** 入切の変化を知りたい画面が登録する。戻り値で解除。 */
export function subscribeSound(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setSfxOn(value: boolean): void {
  sfxOn = value;
  writeFlag(SFX_KEY, value);
  if (value) playSfx('select');
  listeners.forEach((fn) => fn());
}

export function setBgmOn(value: boolean): void {
  bgmOn = value;
  writeFlag(BGM_KEY, value);
  if (native) setNativeBgm(value);
  else if (value) startBgm();
  else bgmEl?.pause();
  listeners.forEach((fn) => fn());
}

// ---- 効果音 ----


let ctx: AudioContext | null = null;
let bgmBus: GainNode | null = null;
const buffers = new Map<SfxFile, AudioBuffer>();

function audio(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    bgmBus = ctx.createGain();
    bgmBus.gain.value = BGM_GAIN;
    bgmBus.connect(ctx.destination);
    for (const name of ['move', 'blocked', 'clear', 'select'] as SfxFile[]) {
      fetch(`${base}/sfx/${name}.wav`)
        .then((r) => r.arrayBuffer())
        .then((d) => ctx!.decodeAudioData(d))
        .then((buf) => buffers.set(name, buf))
        .catch(() => {
          // 読めなければ鳴らさない
        });
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** 鳴らすたびに音程 ±5%・音量 ±10% ずらし、続けて鳴っても機械的に聞こえないようにする。 */
export function playSfx(name: SfxName): void {
  if (!sfxOn) return;
  if (native) {
    playNativeSfx(SFX[name]);
    return;
  }
  const ac = audio();
  const def = SFX[name];
  const buf = buffers.get(def.file);
  if (!ac || !buf) return;
  const jitter = name !== 'clear';
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = def.rate * (jitter ? 1 + (Math.random() * 2 - 1) * 0.05 : 1);
  const g = ac.createGain();
  g.gain.value = def.gain * (jitter ? 1 + (Math.random() * 2 - 1) * 0.1 : 1);
  src.connect(g).connect(ac.destination);
  src.start();
}

// ---- BGM ----

/** BGM の音量。効果音の下で、考えるのを邪魔しない小ささ（約 −20dB）。 */
const BGM_GAIN = 0.1;
let bgmEl: HTMLAudioElement | null = null;
let bgmNode: MediaElementAudioSourceNode | null = null;
let retryArmed = false;

function bgmElement(): HTMLAudioElement | null {
  if (!enabled || typeof Audio === 'undefined') return null;
  if (!bgmEl) {
    bgmEl = new Audio(`${base}/bgm/main.mp3`);
    bgmEl.preload = 'auto';
    bgmEl.loop = true;
  }
  return bgmEl;
}

function startBgm(): void {
  if (!bgmOn) return;
  const el = bgmElement();
  const ac = audio();
  if (!el || !ac || !bgmBus) return;
  if (!bgmNode) {
    bgmNode = ac.createMediaElementSource(el);
    bgmNode.connect(bgmBus);
  }
  bgmBus.gain.cancelScheduledValues(ac.currentTime);
  bgmBus.gain.setValueAtTime(0.0001, ac.currentTime);
  startBgmEnvelope();
  if (el.paused) void el.play().catch(() => armRetry());
}

/** 自動再生は止められるので、最初の操作のあとに始める。 */
// ---- ループの継ぎ目を目立たせない: 曲の終わり約 2.5 秒で音量を下げ、頭の約 2.5 秒で上げる ----
// <audio loop> の素の折り返しだとプチッと鳴るので、音量を曲の位置から決める（上限は BGM_GAIN）。
const BGM_EDGE_FADE = 2.5;
let bgmEnvTimer = 0;
let bgmPlayStart = 0;
function bgmEnvelope(): void {
  const el = bgmEl;
  if (!el || !ctx || !bgmBus || el.paused) return;
  const d = el.duration;
  // 再生を始めた（再開した）直後は 1.2 秒かけて上げる
  let k = Math.min(1, (performance.now() - bgmPlayStart) / 1200);
  if (Number.isFinite(d) && d > BGM_EDGE_FADE * 2) {
    k = Math.min(k, el.currentTime / BGM_EDGE_FADE, (d - el.currentTime) / BGM_EDGE_FADE);
  }
  k = Math.max(0, Math.min(1, k));
  bgmBus.gain.setTargetAtTime(BGM_GAIN * k * k, ctx.currentTime, 0.03);
}
function startBgmEnvelope(): void {
  if (bgmEnvTimer || !bgmEl) return;
  bgmEl.addEventListener('playing', () => {
    bgmPlayStart = performance.now();
  });
  bgmPlayStart = performance.now();
  bgmEnvTimer = window.setInterval(bgmEnvelope, 50);
}

function armRetry(): void {
  if (!enabled || retryArmed) return;
  retryArmed = true;
  const events = ['pointerdown', 'keydown'];
  const go = () => {
    for (const ev of events) window.removeEventListener(ev, go, true);
    retryArmed = false;
    window.setTimeout(startBgm, 0);
  };
  for (const ev of events) window.addEventListener(ev, go, true);
}

if (enabled) {
  if (bgmOn) {
    bgmElement();
    armRetry();
  }
  // 別のタブやアプリに移ったら止め、戻ったら続きから流す。
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) bgmEl?.pause();
    else if (bgmOn && bgmNode) void bgmEl?.play().catch(() => armRetry());
  });
}

// ネイティブ版は、アプリを開いた直後（ホーム画面）から BGM を流す。保存してある入切を読んでから始める。
if (native) {
  void AsyncStorage.getItem(BGM_KEY)
    .then((v) => {
      bgmOn = v !== '0';
    })
    .catch(() => {})
    .then(() => {
      setNativeBgm(bgmOn);
      listeners.forEach((fn) => fn());
    });
}
