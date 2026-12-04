import { saveHours } from "../shared/saveHours.mjs";

// 対象サービスの受付時間と枠を設定する。
export function setTimedHours(context) {
  return saveHours(context, "timed");
}
