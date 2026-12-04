import type { OperationContext } from "../context.ts";
import { serverTimestamp } from "firebase/firestore";
import { integer } from "../shared/validation.ts";
// 同じ記録番号での来場者の二重計上を防ぐ。
export async function recordVisitorGroup({ uid, p, tx, fresh, today, clock }: OperationContext) {
  const r = fresh("visitorGroups");
  if (!(await tx.get(r)).exists())
    tx.set(r, {
      date: today,
      time: clock,
      userId: uid,
      count: integer(p.count, 1, Number.MAX_SAFE_INTEGER),
      createdAt: serverTimestamp(),
    });
  return {};
}
