import type { OperationContext } from "../context.ts";
import {
  requireValue,
  day,
  time,
  integer,
  label,
} from "../shared/validation.ts";
// 抽選枠の定員と当選確率を保存する。
export async function setLotterySlot({ p, tx, ref, fresh, facility }: OperationContext) {
  await facility(p.facilityId, "lottery");
  const r = p.slotId ? ref("lotterySlots", p.slotId) : fresh("lotterySlots"),
    old = (await tx.get(r)).data();
  const date = day(p.date);
  requireValue(
    !old || (old.facilityId === p.facilityId && old.date === date),
    "施設・日付を変更できません。",
  );
  const start = time(p.start),
    end = time(p.end),
    session = time(p.session);
  requireValue(start < end && end <= session, "受付時間を確認してください。");
  tx.set(r, {
    facilityId: p.facilityId,
    date,
    start,
    end,
    session,
    title: label(p.title),
    issued: old?.issued ?? 0,
    capacity: integer(p.capacity, old?.issued ?? 0, 100000),
    probability: integer(p.probability, 0, 100),
  });
  return { id: r.id };
}
