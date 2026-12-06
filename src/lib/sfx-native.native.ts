import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * ネイティブ版の効果音。Web と同じ録音（public/sfx）を expo-audio で鳴らす。
 * 同じ音が重なっても切れないよう、録音ごとに 3 つのプレイヤーを順番に使う。
 * 消音スイッチは尊重する（playsInSilentMode を立てない）。
 */
const SOURCES = {
  move: require('../../public/sfx/move.wav'),
  blocked: require('../../public/sfx/blocked.wav'),
  clear: require('../../public/sfx/clear.wav'),
  select: require('../../public/sfx/select.wav'),
} as const;

const VOICES = 3;
const pools = new Map<string, { players: AudioPlayer[]; next: number }>();
let modeSet = false;

function poolFor(file: keyof typeof SOURCES) {
  let pool = pools.get(file);
  if (!pool) {
    pool = {
      players: Array.from({ length: VOICES }, () => createAudioPlayer(SOURCES[file])),
      next: 0,
    };
    pools.set(file, pool);
  }
  return pool;
}

export function playNativeSfx(def: { file: string; gain: number; rate: number }): void {
  try {
    if (!modeSet) {
      modeSet = true;
      // 他アプリの音楽を止めず、重ねて鳴らす。
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    }
    const pool = poolFor(def.file as keyof typeof SOURCES);
    const player = pool.players[pool.next];
    pool.next = (pool.next + 1) % VOICES;
    player.volume = Math.min(1, def.gain * (1 + (Math.random() * 2 - 1) * 0.1));
    player.playbackRate = def.rate * (def.file === 'clear' ? 1 : 1 + (Math.random() * 2 - 1) * 0.05);
    void player.seekTo(0);
    player.play();
  } catch {
    // 鳴らせなくてもプレイに影響させない
  }
}
