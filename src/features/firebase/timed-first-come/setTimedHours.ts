import type { OperationContext } from "../context.ts";
import { saveHours } from "../shared/saveHours.ts";

// 対象サービスの受付時間と枠を設定する。
export function setTimedHours(context: OperationContext) {
  return saveHours(context, "timed");
}
