import type { OperationContext } from "../context.ts";
import { requireValue, time, label, has } from "../shared/validation.ts";
import {
  kindOf,
  kindLabels,
} from "../../../../backend/functions/facility-types.ts";
// 施設情報を作成・更新する。
export async function saveFacility({ p, action, tx, get, ref, fresh }: OperationContext) {
  const create = action === "createFacility";
  const r = create ? fresh("facilities") : ref("facilities", p.facilityId);
  let existingFacility = {};
  if (!create) {
    existingFacility = await get(r);
  }
  const kind = has(p.kind ?? kindOf(existingFacility), Object.keys(kindLabels));
  const data = {
    name: label(p.name),
    kind,
    ...(kind !== "shop" ? { timed: false } : {}),
    ...(kind !== "restaurant" ? { mobileOrder: false } : {}),
    description: label(p.description, 1000),
    place: label(p.place),
    open: time(p.open),
    close: time(p.close),
  };
  requireValue(data.open < data.close, "営業時間を確認してください。");
  if (create)
    tx.set(r, {
      ...data,
      lottery: false,
      firstCome: false,
      mobileOrder: false,
    });
  else tx.update(r, data);
  return { id: r.id };
}
