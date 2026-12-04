import type { OperationContext } from "../context.ts";
import { requireValue } from "../shared/validation.ts";
import { kindOf } from "../../../../backend/functions/facility-types.ts";
// 施設種別に合うサービスを設定する。
export async function setServices({ p, tx, get, ref }: OperationContext) {
  const r = ref("facilities", p.facilityId);

  const f = await get(r);
  requireValue(
    (!p.timed || kindOf(f) === "shop") &&
      (!p.mobileOrder || kindOf(f) === "restaurant"),
    "この施設種別では選択できません。",
  );
  tx.update(r, {
    kind: kindOf(f),
    timed: p.timed === true,
    lottery: p.lottery === true,
    firstCome: p.firstCome === true,
    mobileOrder: p.mobileOrder === true,
  });
  return {};
}
