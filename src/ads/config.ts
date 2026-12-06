import { Platform } from 'react-native';
import { TestIds } from 'react-native-google-mobile-ads';

/**
 * 広告ユニット ID。開発ビルド（__DEV__）と、本番 ID が未設定のビルドでは Google のテスト用 ID。
 * 本番 ID は EAS の環境変数 EXPO_PUBLIC_ADMOB_BANNER_IOS / EXPO_PUBLIC_ADMOB_BANNER_ANDROID で渡す
 * （アプリ ID は app.config.js が ADMOB_IOS_APP_ID / ADMOB_ANDROID_APP_ID から読む）。git には入れない。
 */
const prod = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS : process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID;

export const BANNER_UNIT_ID: string = !__DEV__ && prod ? prod : TestIds.BANNER;

/** BannerAdSize.BANNER（320x50）の高さ。固定なので、読み込み前後で枠が跳ねない。 */
export const BANNER_HEIGHT = 50;
