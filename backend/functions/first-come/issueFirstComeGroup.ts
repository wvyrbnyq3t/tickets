import type { OperationContext } from "../context.ts";
import { requireValue } from "../shared/validation.ts";
import { issueGroup } from "../shared/issueGroup.ts";

// 全員が入れる最早枠で発券する。
export async function issueFirstComeGroup(context: OperationContext) {
  const { db, tx, p, today, clock } = context;
  requireValue(
    Array.isArray(context.memberIds),
    "参加者を選択してください。",
  );
  const options = await tx.get(
    db
      .collection("facilities").doc(p.facilityId).collection("firstComeSlots")
      .where("facilityId", "==", p.facilityId)
      .where("date", "==", today)
      .where("start", ">=", clock)
      .orderBy("start"),
  );
  const first = options.docs.find(
    (s) =>
      !s.get("timed") &&
      s.get("enabled") !== false &&
      s.get("capacity") - s.get("issued") >= context.memberIds.length,
  );
  requireValue(
    first?.id === p.expectedSlotId,
    "グループ全員が取得できる最も早い枠が変更されました。",
  );

  return issueGroup(context, false);
}
