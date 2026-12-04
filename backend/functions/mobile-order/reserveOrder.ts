import {copyDaily,dailyRef} from "../shared/daily.ts";
import { id } from "../shared/validation.ts";
import type { OperationContext } from "../context.ts";
import { requireValue, integer } from "../shared/validation.ts";
import { snapshotCart } from "./snapshotCart.ts";
// 注文金額を検証し、予約人数と注文を同時に保存する。
export async function reserveOrder({
  db,
  tx,
  ref,
  p,
  uid,
  today,
  clock,
  now,
  get,
  facility,
  user,
}: OperationContext) {
  const slot = ref("mobileOrderTimeSlots", p.slotId, id(p.facilityId)),
    s = await get(slot);
  const venue=await facility(s.facilityId, "mobileOrder");
  const people = integer(p.people ?? 1, 1, 99);
  requireValue(
    s.date === today &&
      clock < s.end &&
      s.withinHours !== false &&
      s.enabled &&
      s.reserved + people <= s.capacity,
    "この枠は受付できません。",
  );
  const cart = await snapshotCart({ get, ref, p }, s.facilityId, s.start),
    order = db.collection("mobileOrders").doc();
  tx.update(slot, { reserved: s.reserved + people });
  const data={
    facilityName:venue.name??"",
    orderId: order.id,
    userId: uid,
    userName: user.displayName ?? user.name ?? "ゲスト",
    facilityId: s.facilityId,
    date: today,
    slotId: slot.id,
    start: s.start,
    end: s.end,
    people,
    ...cart,
    status: "reserved",
    createdAt: now,
    arrivedAt: null,
    queueSequence: null,
    readyAt: null,
    completedAt: null,
    canceledAt: null,
  };
  tx.create(order,data);
  copyDaily(tx,ref("users",uid),order,data);
  return { id: order.id };
}
