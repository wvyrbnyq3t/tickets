import {copyDaily} from "../shared/daily.ts";
import type { OperationContext } from "../context.ts";
import { increment, serverTimestamp } from "firebase/firestore";
import { requireValue } from "../shared/validation.ts";
import { arrivalRestriction } from "../../../../backend/functions/arrival-window.ts";
// 到着・調理・受け渡しと受付枠を更新する。
export async function changeOrderStatus({
  db,p,
  action,
  tx,
  get,
  ref,
  today,
  clock,
}: OperationContext) {
  const r = ref("mobileOrders", p.id),
    o = await get(r);
  const update=(patch:Record<string,unknown>)=>{tx.update(r,patch);copyDaily(db,tx,r,{...o,...patch});};
  const position = ref("queuePositions", r.id, o.facilityId);
  if (action === "cancelOrder") {
    requireValue(o.status === "reserved", "来店待ちの注文を選択してください。");
    tx.update(ref("mobileOrderTimeSlots", o.slotId, o.facilityId), {
      reserved: increment(-o.people),
      lastCanceledOrder: r.id,
    });
    update({ status: "canceled", canceledAt: serverTimestamp() });
  } else if (action === "arriveOrder") {
    // 店舗ごとの通番を採番し、到着とキュー追加を一緒に確定する。
    requireValue(o.status === "reserved", "すでに到着済みです。");
    const restriction = arrivalRestriction(o.date, o.start, today, clock);
    requireValue(!restriction, restriction);
    const counter = ref("queueCounters", o.facilityId, o.facilityId);
    const sequence = ((await tx.get(counter)).data()?.sequence ?? 0) + 1;
    tx.set(counter, { sequence, orderId: r.id });
    tx.set(position, { facilityId: o.facilityId, sequence });
    update({
      status: "arrived",
      arrivedAt: serverTimestamp(),
      queueSequence: sequence,
    });
  } else if (action === "readyOrder") {
    tx.delete(position);
    update({ status: "ready", readyAt: serverTimestamp() });
  } else {
    update({ status: "completed", completedAt: serverTimestamp() });
  }
  return {};
}
