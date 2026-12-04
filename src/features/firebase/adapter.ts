import {accountGroups} from "../groups/accounts";
import { executeFirestore } from "./direct.mjs";
import { initializeApp, type FirebaseOptions } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  runTransaction,
  serverTimestamp,
  collection,
  doc,
  getFirestore,
  getDocsFromServer,
  onSnapshot,
  query,
  where,
  type DocumentData,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

export type EntryAction =
  | "recordVisitorGroup"
  | "scan"
  | "lottery"
  | "issueFirstComeGroup"
  | "issueTimedGroup"
  | "cancelPlanTickets"
  | "cancelFirstCome"
  | "reserveOrder"
  | "editOrder"
  | "cancelOrder"
  | "arriveOrder"
  | "readyOrder"
  | "completeOrder"
  | "setRole"
  | "assign"
  | "createFacility"
  | "editFacility"
  | "setServices"
  | "deleteMenu"
  | "setMenu"
  | "setLotterySlot"
  | "setMobileSlot"
  | "setMobileHours"
  | "setTimedHours"
  | "setFirstComeHours";
type RecordSet =
  | "visitorGroups"
  | "users"
  | "facilities"
  | "lotteryApplications"
  | "lotteryTickets"
  | "firstComeTickets"
  | "mobileOrders"
  | "menus"
  | "lotterySlots"
  | "firstComeSlots"
  | "mobileOrderTimeSlots"
  | "queuePositions";
type FieldFilter = { field: "facilityId" | "userId" | "date" | "groupId"; value: string };
export function createFirebaseAdapter(config: FirebaseOptions) {
  const app = initializeApp(config);
  const auth = getAuth(app),
    db = getFirestore(app);
  const command = httpsCallable<
    {
      action: EntryAction;
      payload: Record<string, unknown>;
      requestId: string;
    },
    Record<string, unknown>
  >(getFunctions(app, "asia-northeast1"), "operate");
  const pending = new Map<string, string>();
  async function execute(
    action: EntryAction,
    payload: Record<string, unknown> = {},
    requestId?: string,
  ) {
    const key = JSON.stringify([auth.currentUser?.uid, action, payload]);
    const token = requestId ?? pending.get(key) ?? crypto.randomUUID();
    pending.set(key, token);
    try {
      // 発券・抽選・注文金額の確定だけを信頼されたサーバーに委任する。
      if (
        ![
          "lottery",
          "issueFirstComeGroup",
          "issueTimedGroup",
          "reserveOrder",
          "editOrder",
        ].includes(action)
      ) {
        if (!auth.currentUser) throw Error("ログインしてください。");
        const result = await executeFirestore(
          db,
          auth.currentUser.uid,
          action,
          payload,
          token,
        );
        pending.delete(key);
        return result as Record<string, unknown>;
      }
      const response = await command({ action, payload, requestId: token });
      pending.delete(key);
      return response.data;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (
        ![
          "functions/deadline-exceeded",
          "functions/unavailable",
          "functions/internal",
          "functions/unknown",
        ].includes(code ?? "")
      )
        pending.delete(key);
      throw error;
    }
  }
  return {
    groups:accountGroups(db),
    async refresh(group: RecordSet, filters: readonly FieldFilter[]) {
      const snap = await getDocsFromServer(
        query(
          collection(db, group),
          ...filters.map((f) => where(f.field, "==", f.value)),
        ),
      );
      return snap.docs.map((s) => ({ ...s.data(), id: s.id }));
    },
    subscribeAssignment(
      facilityId: string,
      uid: string,
      next: (assigned: boolean) => void,
      error: (e: Error) => void,
    ) {
      return onSnapshot(
        doc(db, "facilityAssignments", facilityId, "members", uid),
        (s) => next(s.exists()),
        error,
      );
    },
    execute,
    onUser: (callback: Parameters<typeof onAuthStateChanged>[1]) =>
      onAuthStateChanged(auth, callback),
    async signIn() {
      return (await signInWithPopup(auth, new GoogleAuthProvider())).user;
    },
    async ensureProfile(user: NonNullable<typeof auth.currentUser>) {
      const ref = doc(db, "users", user.uid);
      await runTransaction(db, async (tx) => {
        const snapshot = await tx.get(ref);
        const displayName = user.displayName || "ゲスト";
        if (!snapshot.exists()) {
          tx.set(ref, {
            uid: user.uid,
            displayName,
            role: "guest",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return false;
        }
        if (
          !["admin", "cast", "guest"].includes(snapshot.get("role")) ||
          !snapshot.get("createdAt")
        ) {
          // 旧プロフィールは既存ロールから決定的に移行し、権限の自己昇格を禁止する。
          const role = snapshot.get("role");
          const cast = role === "staff" || role === "facility_manager";
          tx.update(ref, {
            displayName,
            role: cast
              ? "cast"
              : ["admin", "cast", "guest"].includes(role)
                ? role
                : "guest",
            facilityManager: cast
              ? role === "facility_manager"
              : snapshot.get("facilityManager") === true,
            createdAt: snapshot.get("createdAt") ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return;
        }
        tx.update(ref, { displayName, updatedAt: serverTimestamp() });
        return false;
      });
    },
    signOut: () => signOut(auth),
    subscribeProfile(
      uid: string,
      next: (profile: DocumentData | undefined) => void,
      error: (e: Error) => void,
    ) {
      return onSnapshot(doc(db, "users", uid), (s) => next(s.data()), error);
    },
    subscribe(
      group: RecordSet,
      filters: readonly FieldFilter[],
      next: (rows: DocumentData[]) => void,
      error: (e: Error) => void,
    ) {
      return onSnapshot(
        query(
          collection(db, group),
          ...filters.map((f) => where(f.field, "==", f.value)),
        ),
        (snap) => next(snap.docs.map((s) => ({ ...s.data(), id: s.id }))),
        error,
      );
    },
  };
}
