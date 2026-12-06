/** Web 版には広告も同意フォームも無い。ネイティブ版は privacy.native.ts。 */
export async function isPrivacyOptionsRequired(): Promise<boolean> {
  return false;
}

export async function openPrivacyOptions(): Promise<void> {}
