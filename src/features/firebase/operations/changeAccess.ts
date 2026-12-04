import type { OperationContext } from "../context.ts";
import { serverTimestamp } from "firebase/firestore";
import { requireValue, has } from "../shared/validation.ts";
import { roles } from "../../../../backend/functions/user-profile.ts";
// 管理者がロールとゲート権限を変更する。
export async function changeAccess({ uid, p, action, tx, get, ref }: OperationContext) {
  const r = ref("users", p.userId);
  await get(r);
  if (action === "setRole") {
    requireValue(
      p.userId !== uid || p.role === "admin",
      "自分の管理者権限は解除できません。",
    );
    tx.update(r, {
      role: has(p.role, roles),
      facilityManager: p.role === "cast" && p.facilityManager === true,
      updatedAt: serverTimestamp(),
    });
  } else
    tx.update(r, {
      gate: p.enabled === true,
      updatedAt: serverTimestamp(),
    });
  return {};
}
