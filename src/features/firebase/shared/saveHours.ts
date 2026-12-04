import type { OperationContext } from "../context.ts";
import {
  collection,
  doc,
  getDocs,
  increment,
  query,
  where,
} from "firebase/firestore";
import {
  requireValue,
  day,
  time,
  minute,
  hhmm,
  integer,
  slotId,
} from "../shared/validation.ts";
import { kindOf } from "../../../../backend/functions/facility-types.ts";
// 施設・日付単位で受付枠を生成し、既存の予約人数を保持する。
export async function saveHours({ db, p, tx, ref, facility }: OperationContext, service: string) {
  const mobile = service === "mobileOrder",
    f = ref("facilities", p.facilityId);
  const timed = service === "timed",
    interval = timed ? integer(p.interval, 1, 1439) : 10;
  const target = await facility(
    p.facilityId,
    mobile ? "mobileOrder" : timed ? "timed" : "firstCome",
  );
  requireValue(!timed || kindOf(target) === "shop", "ショップ専用です。");
  const date = day(p.date),
    start = time(p.start),
    end = time(p.end),
    duration = minute(end) - minute(start);
  requireValue(
    duration > 0 && duration % interval === 0,
    "利用時間は枠間隔の倍数で指定してください。",
  );
  const capacity = integer(p.capacity, 1, 100000);
  const slots = collection(
    db, "facilities", p.facilityId,
    mobile ? "mobileOrderTimeSlots" : "firstComeSlots",
  );
  // 候補の一覧を取得後、個々の枠をトランザクションで再読込し、予約数の競合を検出する。
  const found = await getDocs(
    query(
      slots,
      where("facilityId", "==", p.facilityId),
      where("date", "==", date),
    ),
  );
  const old = {
    docs: (await Promise.all(found.docs.map((s) => tx.get(s.ref)))).filter(
      (s) => s.exists(),
    ),
  };
  const byId = new Map(old.docs.map((s) => [s.id, s]));
  const active = new Set();
  for (let i = minute(start); i < minute(end); i += interval) {
    const at = hhmm(i),
      key = (timed ? "timed_" : "") + slotId(p.facilityId, date, at),
      s = byId.get(key)?.data();
    active.add(key);
    const count = mobile ? "reserved" : "issued",
      used = s?.[count] ?? 0;
    const cap = mobile && s ? s.capacity : capacity;
    requireValue(cap >= used, "既存予約数を下回る上限です。");
    tx.set(doc(slots, key), {
      facilityId: p.facilityId,
      date,
      start: at,
      end: hhmm(i + interval),
      timed,
      enabled: s?.withinHours === false ? true : (s?.enabled ?? true),
      withinHours: true,
      capacity: cap,
      [count]: used,
    });
  }
  for (const s of old.docs)
    if (!!s.get("timed") === timed && !active.has(s.id))
      tx.update(s.ref, { enabled: false, withinHours: false });
  tx.update(f, { scheduleRevision: increment(1) });
  if (!mobile) {
    const issueStart = time(p.issueStart),
      issueEnd = time(p.issueEnd);
    requireValue(issueStart < issueEnd, "発券時間を確認してください。");
    tx.update(
      f,
      timed
        ? {
            timedConfig: {
              start: issueStart,
              end: issueEnd,
              slotStart: start,
              slotEnd: end,
              capacity,
              interval,
            },
          }
        : { issueStart, issueEnd },
    );
  }
  return {};
}
