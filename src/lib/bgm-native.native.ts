import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';

/**
 * ネイティブ版の BGM。Web と同じ曲（public/bgm/main.mp3）を expo-audio でループする。
 * アプリを開いた直後から流す（ネイティブには自動再生の制限が無い）。
 * - 消音スイッチは尊重する（playsInSilentMode を立てない）。他アプリの音楽は止めず重ねる。
 * - アプリが背景に回ったら止め、戻ったら続きから流す。
 * - ループの継ぎ目は、曲の終わり約 2.5 秒で音量を下げ、頭の約 2.5 秒で上げて目立たせない。
 */
const BGM_GAIN = 0.1;
const EDGE_FADE = 2.5;
const SOURCE = require('../../public/bgm/main.mp3');

let player: AudioPlayer | null = null;
let wanted = false;
let timer: ReturnType<typeof setInterval> | null = null;
let startedAt = 0;
let hooked = false;

function envelope(): void {
  if (!player || !player.playing) return;
  const d = player.duration;
  let k = Math.min(1, (Date.now() - startedAt) / 1200);
  if (Number.isFinite(d) && d > EDGE_FADE * 2) {
    k = Math.min(k, player.currentTime / EDGE_FADE, (d - player.currentTime) / EDGE_FADE);
  }
  k = Math.max(0, Math.min(1, k));
  player.volume = BGM_GAIN * k * k;
}

function play(): void {
  try {
    if (!player) {
      void setAudioModeAsync({
        playsInSilentMode: false,
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
      }).catch(() => {});
      player = createAudioPlayer(SOURCE);
      player.loop = true;
      player.volume = 0;
    }
    if (!player.playing) {
      startedAt = Date.now();
      player.play();
    }
    if (!timer) timer = setInterval(envelope, 50);
  } catch {
    // 鳴らせなくてもプレイに影響させない
  }
}

function pause(): void {
  try {
    player?.pause();
  } catch {
    // 無視
  }
}

/** BGM の入切。入にすると（アプリが前面なら）すぐ流れ、切にすると止まる。 */
export function setNativeBgm(on: boolean): void {
  wanted = on;
  if (!hooked) {
    hooked = true;
    AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        if (wanted) play();
      } else pause();
    });
  }
  if (on) {
    if (AppState.currentState === 'active') play();
  } else pause();
}
