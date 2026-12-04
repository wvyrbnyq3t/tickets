import type { OperationContext } from "../context.ts";
// 施設への担当者割り当てを更新する。
export async function assign({ p, tx, get, ref, member }: OperationContext) {
  await get(ref("users", p.userId));
  await get(ref("facilities", p.facilityId));
  const r = member(p.facilityId, p.userId);
  if (p.enabled === true)
    tx.set(r, { facilityId: p.facilityId, userId: p.userId });
  else tx.delete(r);
  return {};
}
