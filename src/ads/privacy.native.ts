import { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } from 'react-native-google-mobile-ads';

import { initAds } from '@/ads/init';

/**
 * UMP が「取り消し・変更の入口を出すこと」と返した地域（EEA・英国など）かどうか。
 * 同意の確認（initAds）が終わってから聞く。REQUIRED のときだけ設定に「広告とプライバシーの設定」を出す。
 */
export async function isPrivacyOptionsRequired(): Promise<boolean> {
  try {
    await initAds();
    const info = await AdsConsent.getConsentInfo();
    return info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    return false;
  }
}

/** 「広告とプライバシーの設定」を押したとき。UMP のプライバシーオプションのフォームを開く。 */
export async function openPrivacyOptions(): Promise<void> {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    // 開けなくてもゲームは止めない
  }
}
