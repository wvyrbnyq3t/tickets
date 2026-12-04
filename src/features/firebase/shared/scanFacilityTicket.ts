import {copyDaily} from "../shared/daily.ts";
import type { OperationContext } from "../context.ts";
import { doc, serverTimestamp } from "firebase/firestore";
import { requireValue } from "../shared/validation.ts";
// 施設権限と利用時間を確認し、利用認証時だけ使用済みにする。
export async function scanFacilityTicket({
  db, uid,
  p,
  tx,
  get,
  ref,
  member,
  today,
  clock,
}: OperationContext) {
  requireValue(["check", "use"].includes(p.mode), "認証モードが不正です。");
  const first = await tx.get(ref("firstComeTickets", p.id));
  const snap = first.exists()
    ? first
    : await tx.get(ref("lotteryTickets", p.id));
  const t = snap.data();
  requireValue(
    t && t.date === today && t.status === "issued",
    "有効な券がありません。",
  );
  const operator = await get(ref("users", uid));
  requireValue(
    operator.role === "admin" ||
      (operator.role === "cast" &&
        (await tx.get(member(t.facilityId, uid))).exists()),
    "担当外の施設です。",
  );
  if (first.exists())
    requireValue(t.start <= clock && clock < t.end, "利用時間外です。");
  if (p.mode === "use") {
    const patch = {
      status: "used",
      usedAt: serverTimestamp(),
      usedBy: uid,
    };
    tx.update(snap.ref,patch);
    copyDaily(db,tx,snap.ref,{...t,...patch});
    tx.update(doc(db,"facilities",t.facilityId,snap.ref.parent.id,snap.id),patch);
  }
  return { status: p.mode === "use" ? "used" : "valid" };
}
