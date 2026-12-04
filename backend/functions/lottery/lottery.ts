import {copyDaily,dailyRef} from "../shared/daily.ts";
import { id } from "../shared/validation.ts";
import type { OperationContext } from "../context.ts";
import { requireValue } from "../shared/validation.ts";
// アカウント×利用日×施設の応募履歴を確認し、グループ全員に同じ抽選結果を記録する。
export async function lottery({
  db,
  tx,
  ref,
  p,
  uid,
  today,
  clock,
  now,
  random,
  get,
  memberIds: ids, names,
  facility,
}: OperationContext) {
  const r = ref("lotterySlots", p.slotId, id(p.facilityId)),
    slot = await get(r);
  const venue=await facility(slot.facilityId, "lottery");
  if (p.expectedSession !== undefined)
    requireValue(
      slot.session === p.expectedSession && slot.issued < slot.capacity,
      "抽選枠が変更されました。利用枠を確認してください。",
    );
  requireValue(
    slot.date === today && slot.start <= clock && clock < slot.end,
    "抽選受付時間外です。",
  );
  const guards = ids.map((key) =>
    ref("users", key)
      .collection("ticketDays").doc(today).collection("lotteryGuards")
      .doc(slot.facilityId),
  );
  const existing = await tx.getAll(...guards);
  requireValue(
    existing.every((g) => !g.exists),
    "この施設の抽選に応募済みのメンバーがあります。",
  );
  // 旧版で当日に応募済みの人も再応募できない。従来の履歴をそのまま参照する。
  for(const member of ids){
    const history=await tx.get(db.collection("lotteryApplications").where("userId","==",member).where("date","==",today).where("facilityId","==",slot.facilityId).limit(1));
    requireValue(history.empty,"この施設に応募済みのメンバーがいます。");
  }
  const won =
    slot.capacity - slot.issued >= ids.length &&
    random < slot.probability * 100;
  const entries = ids.map((key, i) => {
    const entry = db.collection("lotteryApplications").doc();
    const shared = {
      userId: key,
      ownerName:names.get(key)??key, bookedBy: uid, groupId:p.groupId??null,
      facilityId: slot.facilityId,
      slotId: p.slotId,
      date: today,
      createdAt: now,
    };
    const ticket = won ? db.collection("lotteryTickets").doc() : null;
    tx.create(guards[i], { applicationId: entry.id });
    tx.create(entry, {
      ...shared,
      status: won ? "won" : "lost",
      ticketId: ticket?.id ?? null,
    });
    if (ticket) {
      const data = { ...shared, status:"issued", facilityName:venue.name??"",session:slot.session,title:slot.title??"" };
      copyDaily(tx,ref("users",key),ticket,data);
      tx.create(ticket, data);
      tx.create(ref("lotteryTickets",ticket.id,slot.facilityId), data);
    }
    return { id: entry.id, ticketId: ticket?.id ?? null };
  });
  if (won) tx.update(r, { issued: slot.issued + ids.length });
  return {
    ...entries[0],
    won,
    ticketIds: entries.map((e) => e.ticketId),
  };
}
