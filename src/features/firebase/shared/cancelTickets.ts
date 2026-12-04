import {copyDaily} from "../shared/daily.ts";
import type { OperationContext } from "../context.ts";
import { doc, runTransaction, serverTimestamp, increment } from "firebase/firestore";
import { requireValue } from "./validation.ts";
// 各券の無効化と残席返却を同時に確定する。
export async function cancelTickets({ db, uid, action, p, ref }: Pick<OperationContext, "db" | "uid" | "action" | "p" | "ref">) {
  const items = action === "cancelFirstCome" ? [{ id: p.id }] : p.tickets;
  requireValue(
    Array.isArray(items) && items.length > 0 && items.length <= 200,
    "チケットを選択してください。",
  );
  for (const item of items) {
    await runTransaction(db, async (tx) => {
      const r = ref(
        item.lottery ? "lotteryTickets" : "firstComeTickets",
        item.id,
      );
      const ticket = (await tx.get(r)).data();
      requireValue(
        ticket != null,
        "チケットを確認してください。",
      );
      if (ticket.status === "canceled") return;
      const slot = ref(
        item.lottery ? "lotterySlots" : "firstComeSlots",
        ticket.slotId, ticket.facilityId,
      );
      const patch = { status:"canceled", canceledAt:serverTimestamp() };
      tx.update(r,patch);
      copyDaily(db,tx,r,{...ticket,...patch});
      tx.update(doc(db,"facilities",ticket.facilityId,r.parent.id,r.id),patch);
      tx.update(slot, { issued: increment(-1), lastCanceledTicket: r.id });
    });
  }
  return {};
}
