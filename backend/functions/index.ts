import type { DocumentReference, DocumentData } from "firebase-admin/firestore";
import { lottery } from "./lottery/lottery.ts";
import { reserveOrder } from "./mobile-order/reserveOrder.ts";
import { editOrder } from "./mobile-order/editOrder.ts";
import { issueFirstComeGroup } from "./first-come/issueFirstComeGroup.ts";
import { issueTimedGroup } from "./timed-first-come/issueTimedGroup.ts";
import { randomInt } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";

initializeApp();
const db = getFirestore();
import { id, requireValue, fail } from "./shared/validation.ts";
const handlers = {
  lottery,
  reserveOrder,
  editOrder,
  issueFirstComeGroup,
  issueTimedGroup,
};
const ref = (collection: string, key: string, facilityId?: string) =>
  facilityId === undefined
    ? db.collection(collection).doc(id(key))
    : db
        .collection("facilities")
        .doc(id(facilityId))
        .collection(collection)
        .doc(id(key));
// 同じリクエストIDの再送には保存済みの結果を返し、通信断による二重発券・再抽選を防ぐ。
export const operate = onCall(
  { region: "asia-northeast1" },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) fail("ログインしてください。", "unauthenticated");
    const { action, payload: p = {}, requestId } = request.data ?? {};
    const receipt = db
      .collection("operationReceipts")
      .doc(uid)
      .collection("requests")
      .doc(id(requestId));
    // 競合による再実行でも乱数は一度だけ引き、締切・利用日は再実行時点で評価する。
    const random = action === "lottery" ? randomInt(10000) : 0;
    return db.runTransaction(async (tx) => {
      const now = Date.now();
      const jst = new Date(now + 9 * 3600000).toISOString();
      const today = jst.slice(0, 10),
        clock = jst.slice(11, 16);
      const prior = await tx.get(receipt);
      const profile = ref("users", uid),
        userSnap = await tx.get(profile);
      requireValue(userSnap.exists, "プロフィール登録を完了してください。");
      const user = userSnap.data();
      if (!user) fail("プロフィールが見つかりません。");
      const get = async (r: DocumentReference) => {
        const s = await tx.get(r);
        if (!s.exists) fail("データが見つかりません。", "not-found");
        return s.data() ?? fail("データが見つかりません。", "not-found");
      };
      const owned = (record: DocumentData) =>
        requireValue(
          record.userId === uid,
          "本人のデータのみ操作できます。",
          "permission-denied",
        );
      const facility = async (facilityId: string, service: string) => {
        const f = await get(ref("facilities", facilityId));
        requireValue(f[service] === true, "この施設は受付していません。");
        return f;
      };
      if (!Object.hasOwn(handlers, action))
        fail("操作が不正です。", "invalid-argument");
      // 発券対象は認証済みアカウント。グループの申込権限を検証してから各機能に渡す。
      let memberIds: string[] = [];
      const names = new Map([[uid, user.displayName ?? uid]]);
      if (
        ["lottery", "issueFirstComeGroup", "issueTimedGroup"].includes(action)
      ) {
        memberIds = p.memberIds;
        requireValue(
          Array.isArray(memberIds) &&
            memberIds.length > 0 &&
            memberIds.every(
              (id) => typeof id === "string" && id.length && !id.includes("/"),
            ) &&
            new Set(memberIds).size === memberIds.length,
          "参加者を選択してください。",
        );
        if (p.groupId != null) {
          const group = ref("accountGroups", p.groupId);
          const members = await tx.getAll(
            ...[...new Set([uid, ...memberIds])].map((id) =>
              group.collection("accountMembers").doc(id),
            ),
          );
          for (const m of members)
            if (m.exists) names.set(m.id, m.get("displayName"));
          requireValue(
            members.every((m) => m.exists),
            "参加中のグループメンバーのみ申し込めます。",
            "permission-denied",
          );
        } else
          requireValue(
            memberIds.length === 1 && memberIds[0] === uid,
            "個人申込は本人のみです。",
            "permission-denied",
          );
      }
      if (prior.exists) {
        requireValue(
          prior.get("action") === action &&
            prior.get("scope") ===
              JSON.stringify([p.groupId ?? null, p.memberIds ?? null]),
          "リクエスト番号が重複しています。",
        );
        return prior.get("result");
      }
      const result = await handlers[action as keyof typeof handlers]({
        db,
        tx,
        ref,
        p,
        uid,
        today,
        clock,
        jst,
        now,
        random,
        get,
        owned,
        memberIds,
        names,
        facility,
        user,
      });
      tx.create(receipt, {
        action,
        result,
        scope: JSON.stringify([p.groupId ?? null, p.memberIds ?? null]),
        createdAt: now,
      });
      return result;
    });
  },
);
