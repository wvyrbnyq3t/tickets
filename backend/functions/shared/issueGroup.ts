import {copyDaily,dailyRef} from "../shared/daily.ts";
import { id } from "../shared/validation.ts";
import type { OperationContext } from "../context.ts";
import { requireValue } from "../shared/validation.ts";
import { kindOf } from "../facility-types.ts";
// 先着2方式の同時保有制限とグループ一括発券を同じトランザクションで処理する。
export async function issueGroup(
  { db, tx, ref, p, uid, today, clock, now, get, memberIds: ids, names, facility }: OperationContext,
  timed: boolean,
) {
  const lastKey = timed ? "lastTimedId" : "lastFirstComeId";
  const f = await facility(p.facilityId, timed ? "timed" : "firstCome");
  requireValue(
    (!timed || kindOf(f) === "shop") &&
      (timed ? f.timedConfig?.start : f.issueStart) <= clock &&
      clock < (timed ? f.timedConfig?.end : f.issueEnd),
    "発券時間外です。",
  );
  const slotRef = ref("firstComeSlots", p.expectedSlotId, id(p.facilityId)),
    slot = await get(slotRef);
  requireValue(
    !!slot.timed === timed &&
      slot.enabled !== false &&
      slot.facilityId === p.facilityId &&
      slot.date === today &&
      slot.start >= clock &&
      p.expectedTime === slot.start + "〜" + slot.end &&
      slot.issued + ids.length <= slot.capacity,
    "選択した人数分の空き枠がありません。",
  );
  const claims = await Promise.all(
    ids.map(async (key) => {
      const accountDay = ref("users",key).collection("ticketDays").doc(today);
      const t = (await tx.get(accountDay)).data() ?? {};
      let expire;
      if(!t[lastKey]){
        // 旧版では1人が複数の入園券を持てたため、当日の該当券をすべて検証する。
        const history=await tx.get(db.collection("firstComeTickets").where("userId","==",key).where("date","==",today));
        for(const old of history.docs.map(d=>d.data()).filter(d=>Boolean(d.timed)===timed)){
          requireValue(old.status!=="issued" || old.end<=clock,"有効なチケットを保有しています。");
          requireValue(old.usedAt || old.canceledAt || now>=old.createdAt+7200000,"まだ再取得できません。");
        }
      }
      if (t[lastKey]) {
        const lastRef = ref("firstComeTickets", t[lastKey]),
          last = await get(lastRef);
        requireValue(
          !(
            last.status === "issued" &&
            last.date === today &&
            clock < last.end
          ) &&
            (last.usedAt || last.canceledAt || now >= last.createdAt + 7200000),
          "まだ再取得できないチケットがあります。",
        );
        if (last.status === "issued") expire = { root:lastRef, daily:dailyRef(ref("users",key),today,"firstComeTickets",lastRef.id), mirror:ref("firstComeTickets",lastRef.id,last.facilityId) };
      }
      return {
        key,
        accountDay,
        expire,
        ticket: db.collection("firstComeTickets").doc(),
      };
    }),
  );
  tx.update(slotRef, { issued: slot.issued + claims.length });
  for (const { key, accountDay, expire, ticket } of claims) {
    if (expire) {
      tx.update(expire.daily,{"data.status":"expired"});
      tx.update(expire.root,{status:"expired"});
      tx.update(expire.mirror,{status:"expired"});
    }
    const data = {
      userId: key,
      ownerName:names.get(key)??key, bookedBy: uid, groupId:p.groupId??null,
      facilityId: p.facilityId,
      date: today,
      slotId: slotRef.id,
      timed,
      start: slot.start,
      end: slot.end,
      status: "issued",
      createdAt: now,
    };
    const snapshot={...data,facilityName:f.name??""};
    copyDaily(tx,ref("users",key),ticket,snapshot);
    tx.create(ticket,snapshot);
    tx.create(ref("firstComeTickets",ticket.id,p.facilityId),snapshot);
    tx.set(accountDay, { [lastKey]: ticket.id }, {merge:true});
  }
  return { ids: claims.map((c) => c.ticket.id) };
}
