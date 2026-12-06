import mobileAds, { AdsConsent } from 'react-native-google-mobile-ads';
import { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { Platform } from 'react-native';

let starting: Promise<boolean> | null = null;

/**
 * 同意（UMP）→ ATT（iOS）→ SDK 初期化。起動後に 1 度だけ走る。
 * 戻り値は「広告を要求してよいか」。何が失敗してもゲームは止めない（false を返すだけ）。
 * UMP は EEA・英国などでだけフォームが出る。ATT を拒否されても非パーソナライズで広告は出せる。
 */
export function initAds(): Promise<boolean> {
  starting ??= (async () => {
    try {
      // 1. UMP
      await AdsConsent.gatherConsent();

      // 2. ATT（iOS。まだ聞いていないときだけ）
      if (Platform.OS === 'ios') {
        const { status } = await getTrackingPermissionsAsync();
        if (status === 'undetermined') await requestTrackingPermissionsAsync();
      }

      const info = await AdsConsent.getConsentInfo();
      if (!info.canRequestAds) return false;

      // 3. 初期化
      await mobileAds().initialize();
      return true;
    } catch {
      return false;
    }
  })();
  return starting;
}
