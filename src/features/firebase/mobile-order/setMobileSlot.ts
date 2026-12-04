import type { OperationContext } from "../context.ts";
import { requireValue, integer } from "../shared/validation.ts";
// 予約数を下回らない範囲で注文枠の受付を変更する。
export async function setMobileSlot({ p, tx, get, ref }: OperationContext) {
  const r = ref("mobileOrderTimeSlots", p.slotId),
    s = await get(r);

  requireValue(
    s.withinHours !== false || p.enabled !== true,
    "営業時間外の枠です。",
  );
  tx.update(r, {
    enabled: p.enabled === true,
    capacity: integer(p.capacity, s.reserved, 100000),
  });
  return {};
}
