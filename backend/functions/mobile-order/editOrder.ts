import {copyDaily,dailyRef} from "../shared/daily.ts";
import type { OperationContext } from "../context.ts";
import { requireValue } from "../shared/validation.ts";
import { snapshotCart } from "./snapshotCart.ts";
// 既存の注文と価格を照合して、来店前の明細を更新する。
export async function editOrder({ tx, ref, p, get, owned }: OperationContext) {
  const reference = ref("mobileOrders", p.id);
  const order = await get(reference);
  owned(order);
  requireValue(order.status === "reserved", "来店待ちの注文のみ変更できます。");
  const cart=await snapshotCart(
      { get, ref, p },
      order.facilityId,
      order.start,
      order.items,
    );
  tx.update(reference,cart);
  copyDaily(tx,ref("users",order.userId),reference,{...order,...cart});
  return {};
}
