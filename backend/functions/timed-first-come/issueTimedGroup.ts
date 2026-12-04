import type { OperationContext } from "../context.ts";
import { issueGroup } from "../shared/issueGroup.ts";

// 選択枠で発券する。
export function issueTimedGroup(context: OperationContext) {
  return issueGroup(context, true);
}
