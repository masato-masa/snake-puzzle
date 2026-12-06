import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isPrivacyOptionsRequired, openPrivacyOptions } from '@/ads/privacy';
import { feedbackTap } from '@/lib/feedback';
import { isBgmOn, isSfxOn, setBgmOn, setSfxOn, subscribeSound } from '@/lib/sound';
import { colors, ui } from '@/theme';

/**
 * 右上の「おと」ボタン。押すと効果音と BGM の入切が 2 行出る。
 * ネイティブ版は、広告の同意を変えられる入口（UMP が必要と言った地域のみ）として「せってい」を出す。BackButton と同じ見た目・同じ高さ。
 * 画面全体に重ねて置く（背景の外）。時計の帯やノッチの分は自分で下げる。
 */
export function SoundButton() {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const [, setTick] = useState(0);
  useEffect(() => subscribeSound(() => setTick((n) => n + 1)), []);
  // ネイティブ版は、UMP が必要と言った地域でだけ「設定」を出す（広告の同意を取り消せる入口）。
  const [privacyRequired, setPrivacyRequired] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    isPrivacyOptionsRequired().then((v) => {
      if (active) setPrivacyRequired(v);
    });
    return () => {
      active = false;
    };
  }, []);

  const isWeb = Platform.OS === 'web';
  if (!isWeb && !privacyRequired) return null;

  return (
    <View style={[styles.wrap, { top: 18 + insets.top, right: 16 + insets.right }]}>
      <Pressable
        onPress={() => {
          feedbackTap();
          setOpen((o) => !o);
        }} hitSlop={6} style={styles.button}>
        <Text style={styles.text}>{isWeb ? '♪ おと' : '⚙ せってい'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.panel}>
          {isWeb ? (
            <>
              <Row label="効果音" on={isSfxOn()} onPress={() => setSfxOn(!isSfxOn())} />
              <Row label="BGM" on={isBgmOn()} onPress={() => setBgmOn(!isBgmOn())} />
            </>
          ) : (
            <Pressable
              onPress={() => {
                feedbackTap();
                void openPrivacyOptions();
              }}
              style={styles.row}>
              <Text style={styles.rowLabel}>広告とプライバシーの設定</Text>
            </Pressable>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Row({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.row} accessibilityRole="switch" accessibilityState={{ checked: on }}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={[styles.pill, on ? styles.pillOn : null]}>
        <Text style={[styles.pillText, on ? styles.pillTextOn : null]}>{on ? 'ON' : 'OFF'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    zIndex: 20,
    alignItems: 'flex-end',
  },
  button: {
    backgroundColor: colors.panel,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.panelBorder,
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    ...ui.shadow,
    shadowOffset: { width: 0, height: 2 },
  },
  text: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '900',
  },
  panel: {
    marginTop: 8,
    backgroundColor: colors.panel,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.panelBorder,
    paddingVertical: 6,
    paddingHorizontal: 10,
    gap: 4,
    ...ui.shadow,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 44,
    minWidth: 150,
  },
  rowLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  pill: {
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 10,
    backgroundColor: colors.panelBorder,
  },
  pillOn: {
    backgroundColor: colors.text,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.text,
  },
  pillTextOn: {
    color: colors.panel,
  },
});
