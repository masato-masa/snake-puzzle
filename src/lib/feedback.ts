import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { playSfx } from './sound';

/** ボタンを押した・シートを開いた。 */
export const feedbackTap = () => {
  playSfx('tap');
  run(() => Haptics.selectionAsync());
};

/** もどる・閉じる。 */
export const feedbackBack = () => {
  playSfx('back');
  run(() => Haptics.selectionAsync());
};

/** 1 手もどした。 */
export const feedbackUndo = () => {
  playSfx('undo');
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
};

/** やりなおした。 */
export const feedbackReset = () => {
  playSfx('reset');
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
};

/** ステージを選んだ。 */
export const feedbackPick = () => {
  playSfx('pick');
  run(() => Haptics.selectionAsync());
};

/** Web では触覚フィードバックが無いので黙って何もしない（音は Web だけ鳴る。sound.ts）。 */
const enabled = Platform.OS !== 'web';

const run = (fn: () => Promise<void>) => {
  if (!enabled) return;
  fn().catch(() => {
    // 端末が対応していなくてもプレイに影響させない
  });
};

/** ヘビが動いたとき。 */
export const feedbackMove = () => {
  playSfx('move');
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
};

/** 動けない向きに払ったとき。 */
export const feedbackBlocked = () => {
  playSfx('blocked');
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
};

/** クリアしたとき。 */
export const feedbackClear = () => {
  playSfx('clear');
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
};

/** ヘビを選んだ・ヒントを出したとき。 */
export const feedbackSelect = () => {
  playSfx('select');
  run(() => Haptics.selectionAsync());
};
