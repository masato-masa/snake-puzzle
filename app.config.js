// app.json を土台に、AdMob とトラッキング許可の設定を足す。
//
// AdMob のアプリ ID（本番）は EAS の環境変数で渡す（git に入れない）:
//   ADMOB_IOS_APP_ID      例 ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
//   ADMOB_ANDROID_APP_ID
// 広告ユニット ID は実行時の EXPO_PUBLIC_ADMOB_BANNER_IOS / _ANDROID（src/ads/config.ts）。
// 未設定なら Google 公式のテスト用 ID を使う。ただし本番ビルド（EAS_BUILD_PROFILE=production）では
// アプリ ID が無いと止める（テスト ID のままストアに出さないため）。

/** Google 公式のサンプルアプリ ID（テスト用）。 */
const TEST_APP_ID = {
  ios: 'ca-app-pub-3940256099942544~1458002511',
  android: 'ca-app-pub-3940256099942544~3347511713',
};

const TRACKING_MESSAGE = '広告をあなたに合ったものにするために使います。許可しなくても遊べます。';

module.exports = ({ config }) => {
  const iosAppId = process.env.ADMOB_IOS_APP_ID;
  const androidAppId = process.env.ADMOB_ANDROID_APP_ID;

  if (process.env.EAS_BUILD_PROFILE === 'production') {
    const missing = [
      !iosAppId && 'ADMOB_IOS_APP_ID',
      !androidAppId && 'ADMOB_ANDROID_APP_ID',
      !process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS && 'EXPO_PUBLIC_ADMOB_BANNER_IOS',
      !process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID && 'EXPO_PUBLIC_ADMOB_BANNER_ANDROID',
    ].filter(Boolean);
    if (missing.length) {
      throw new Error(`本番ビルドに必要な AdMob の環境変数がありません: ${missing.join(', ')}`);
    }
  }

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      [
        'react-native-google-mobile-ads',
        {
          iosAppId: iosAppId || TEST_APP_ID.ios,
          androidAppId: androidAppId || TEST_APP_ID.android,
          userTrackingUsageDescription: TRACKING_MESSAGE,
          // Google のバナー配信に必要な SKAdNetwork（広告ネットワークごとの ID は配信先を足すときに増やす）
          skAdNetworkItems: ['cstr6suwn9.skadnetwork'],
        },
      ],
      ['expo-tracking-transparency', { userTrackingPermission: TRACKING_MESSAGE }],
      'expo-audio',
    ],
  };
};
