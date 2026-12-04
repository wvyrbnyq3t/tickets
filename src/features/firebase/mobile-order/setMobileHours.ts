import type { OperationContext } from "../context.ts";
import { saveHours } from "../shared/saveHours.ts";

// 対象サービスの受付時間と枠を設定する。
export function setMobileHours(context: OperationContext) {
  return saveHours(context, "mobileOrder");
}
