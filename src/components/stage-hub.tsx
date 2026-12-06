import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { DifficultyMeter } from '@/components/difficulty-meter';
import { SkyBackground } from '@/components/sky-background';
import { WoodSign } from '@/components/wood-sign';
import { displayName, getLevel, LEVELS, worldOf } from '@/levels/levels';
import { feedbackTap } from '@/lib/feedback';
import { TILE_IMAGES } from '@/lib/tile-images';
import { colors, ui } from '@/theme';
import { SoundButton } from './sound-button';
import { SHOW_DEV_TOOLS } from '@/lib/dev-tools';

type Props = {
  /** ホーム画面に反映されている、いま選ばれているステージ。 */
  levelId: string;
  /** プレイボタンを押したとき。 */
  onPlay: () => void;
  /** タイルをタップしたときに、ステージ一覧をかぶせて開く。 */
  onOpenList: () => void;
  /** 右下の小さな「テスト用」ボタンを押したとき。 */
  onOpenTest: () => void;
  /** むげんモードで次に遊ぶ面の番号。 */
  endlessNext: number;
  /** 「むげん」を押したとき。ストア版にも出す本番の機能。 */
  onOpenEndless: () => void;
};

/**
 * ステージ選択のホーム画面。中央の大きなタイルをタップすると一覧（StagePath）が
 * かぶさって開く。一覧でステージを選ぶとこの画面に反映されるだけで、
 * 実際にプレイが始まるのは「プレイ」ボタンを押したときだけ。
 */
export function StageHub({
  levelId,
  onPlay,
  onOpenList,
  onOpenTest,
  endlessNext,
  onOpenEndless,
}: Props) {
  const level = getLevel(levelId) ?? LEVELS[0];
  const world = worldOf(level.id);
  const theme = world?.theme ?? 'meadow';

  return (
    <View style={styles.screen}>
      <SkyBackground theme={theme}>
        <View style={styles.root}>
          <WoodSign eyebrow={world?.name ?? ''} title={displayName(level)} />
          <DifficultyMeter level={level.difficulty ?? 1} />

          <Pressable
            onPress={() => {
              feedbackTap();
              onOpenList();
            }}
            style={({ pressed }) => [styles.tileWrap, pressed && styles.tileWrapPressed]}>
            <Image source={TILE_IMAGES[theme]} resizeMode="contain" style={styles.tileImage} />
          </Pressable>

          <Pressable
            onPress={() => {
              feedbackTap();
              onPlay();
            }}
            style={({ pressed }) => [styles.playButton, pressed && styles.playButtonPressed]}>
            <LinearGradient
              colors={[colors.gemTealLight, colors.gemTealDark]}
              style={styles.playFace}>
              <Text style={styles.playText}>プレイ</Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={() => {
              feedbackTap();
              onOpenEndless();
            }}
            accessibilityLabel="むげんモード"
            style={({ pressed }) => [styles.endlessButton, pressed && styles.endlessButtonPressed]}>
            <Text style={styles.endlessText}>むげん</Text>
            <Text style={styles.endlessSub}>
              {endlessNext > 1 ? `${endlessNext} めんから` : 'つぎつぎ うまれる めん'}
            </Text>
          </Pressable>

          {SHOW_DEV_TOOLS ? (
            <Pressable
              onPress={() => {
                feedbackTap();
                onOpenTest();
              }}
              hitSlop={8}
              style={({ pressed }) => [styles.testButton, pressed && styles.testButtonPressed]}>
              <Text style={styles.testButtonText}>テスト用</Text>
            </Pressable>
          ) : null}
        </View>
      </SkyBackground>
      <SoundButton />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  root: {
    position: 'relative',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    // 上は右上の「おと」ボタン、下は右下の「テスト用」に重ならない分をあける（320×568 で看板とボタンが重なっていた）。
    paddingTop: 62,
    paddingBottom: 48,
    paddingHorizontal: 24,
  },
  tileWrap: {
    width: '78%',
    aspectRatio: 1,
    maxWidth: 320,
    // 縦が足りない画面では、絵のほうを縮めて収める。
    flexShrink: 1,
    minHeight: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileWrapPressed: {
    transform: [{ scale: 0.97 }],
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  playButton: {
    marginTop: 4,
    borderRadius: 999,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: colors.gemTealDark,
    ...ui.shadow,
  },
  playButtonPressed: {
    marginTop: 7,
    borderBottomWidth: 3,
  },
  playFace: {
    minWidth: 168,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playText: {
    color: colors.textOnDark,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 4,
  },
  endlessButton: {
    minWidth: 168,
    alignItems: 'center',
    backgroundColor: colors.panel,
    borderRadius: 999,
    borderWidth: 3,
    borderBottomWidth: 5,
    borderColor: colors.panelBorder,
    paddingVertical: 8,
    paddingHorizontal: 28,
    ...ui.shadow,
  },
  endlessButtonPressed: {
    marginTop: 2,
    borderBottomWidth: 3,
  },
  endlessText: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 4,
  },
  endlessSub: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  testButton: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  testButtonPressed: {
    opacity: 0.6,
  },
  testButtonText: {
    color: colors.textOnDark,
    fontSize: 12,
    fontWeight: '700',
    opacity: 0.8,
  },
});
