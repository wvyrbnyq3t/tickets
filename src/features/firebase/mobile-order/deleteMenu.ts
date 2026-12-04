import type { OperationContext } from "../context.ts";
import { requireValue } from "../shared/validation.ts";
// 担当店舗の商品を削除する。
export async function deleteMenu({ p, tx, get, ref, facility }: OperationContext) {
  await facility(p.facilityId, "mobileOrder");
  const r = ref("menus", p.menuId),
    item = await get(r);
  requireValue(item.facilityId === p.facilityId, "担当外の商品です。");
  tx.delete(r);
  return {};
}
