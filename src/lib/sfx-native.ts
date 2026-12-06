/** Web 版は sound.ts の WebAudio で鳴らすので、ここは何もしない（ネイティブ版は sfx-native.native.ts）。 */
export function playNativeSfx(_def: { file: string; gain: number; rate: number }): void {}
