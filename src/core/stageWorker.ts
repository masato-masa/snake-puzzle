// むげん（101 面以降）の生成を別スレッドで走らせる入口。1 面 1.5 秒かかることがあるため。
import { buildStage } from './stages';

self.onmessage = (e: MessageEvent<{ id: number; no: number }>) => {
  const { id, no } = e.data;
  try {
    (self as unknown as Worker).postMessage({ id, stage: buildStage(no) });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String(err) });
  }
};
