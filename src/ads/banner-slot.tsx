import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BANNER_HEIGHT, BANNER_UNIT_ID } from '@/ads/config';
import { initAds } from '@/ads/init';
import { colors } from '@/theme';

/**
 * 画面下端に固定するバナー（バナーのみ。インタースティシャルは出さない）。
 * 高さ（バナー 50 ＋ 下のセーフエリア）は起動直後から確保するので、広告が読み込まれても画面は動かない。
 * ルートレイアウトで 1 度だけ置く。画面側は残りの高さに収まるので、盤面・ボタンに重ならない。
 */
export function AdBannerSlot() {
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    initAds().then((ok) => {
      if (active) setReady(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={[styles.slot, { height: BANNER_HEIGHT + insets.bottom, paddingBottom: insets.bottom }]}>
      {ready ? <BannerAd unitId={BANNER_UNIT_ID} size={BannerAdSize.BANNER} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.skyBottom,
  },
});
