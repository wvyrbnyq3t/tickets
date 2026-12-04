import { issueGroup } from "../shared/issueGroup.js";
// 選択枠で発券する。
export function issueTimedGroup(context) {
    return issueGroup(context, true);
}
