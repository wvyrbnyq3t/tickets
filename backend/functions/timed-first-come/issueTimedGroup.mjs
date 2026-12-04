import { issueGroup } from "../shared/issueGroup.mjs";

// 選択枠で発券する。
export function issueTimedGroup(context) {
  return issueGroup(context, true);
}
