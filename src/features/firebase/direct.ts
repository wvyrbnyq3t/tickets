import type {Firestore,DocumentReference,DocumentData} from "firebase/firestore";
import { cancelTickets } from "./shared/cancelTickets.ts";
import { scanFacilityTicket } from "./shared/scanFacilityTicket.ts";
import { recordVisitorGroup } from "./operations/recordVisitorGroup.ts";
import { changeOrderStatus } from "./mobile-order/changeOrderStatus.ts";
import { changeAccess } from "./operations/changeAccess.ts";
import { assign } from "./operations/assign.ts";
import { saveFacility } from "./operations/saveFacility.ts";
import { setServices } from "./operations/setServices.ts";
import { deleteMenu } from "./mobile-order/deleteMenu.ts";
import { setMenu } from "./mobile-order/setMenu.ts";
import { setLotterySlot } from "./lottery/setLotterySlot.ts";
import { setMobileSlot } from "./mobile-order/setMobileSlot.ts";
import { setFirstComeHours } from "./first-come/setFirstComeHours.ts";
import { setTimedHours } from "./timed-first-come/setTimedHours.ts";
import { setMobileHours } from "./mobile-order/setMobileHours.ts";
import { id, requireValue } from "./shared/validation.ts";
import { collection, doc, runTransaction } from "firebase/firestore";

const handlers = {
  setRole: changeAccess,
  createFacility: saveFacility,
  editFacility: saveFacility,
  cancelOrder: changeOrderStatus,
  readyOrder: changeOrderStatus,
  completeOrder: changeOrderStatus,
  arriveOrder: changeOrderStatus,
  recordVisitorGroup,
  assign,
  setServices,
  deleteMenu,
  setMenu,
  setLotterySlot,
  setMobileSlot,
  setFirstComeHours,
  setTimedHours,
  setMobileHours,
};
export async function executeFirestore(db: Firestore, uid: string, action: string, p: DocumentData, token: string) {
  const ref = (group: string, key: string, facilityId = p.facilityId) =>
    ["firstComeSlots","lotterySlots","mobileOrderTimeSlots","menus","queueCounters","queuePositions"].includes(group)
      ? doc(db, "facilities", id(facilityId), group, id(key))
      : doc(db, group, id(key));
  const fresh = (group) => ref(group, token);
  const member = (facility, user) =>
    doc(db, "facilityAssignments", id(facility), "members", id(user));
  const now = Date.now();
  const jst = new Date(now + 9 * 3600000).toISOString();
  const today = jst.slice(0, 10),
    clock = jst.slice(11, 16);
  // 各券と残席の返却は一対一。途中で通信が切れても同じ選択で再試行できる。
  if (action === "cancelPlanTickets" || action === "cancelFirstCome") {
    return cancelTickets({ db, uid, action, p, ref });
  }
  return runTransaction(db, async (tx) => {
    const get = async (r: DocumentReference) => {
      const snap = await tx.get(r);
      requireValue(snap.exists(), "対象のデータがありません。");
      return snap.data();
    };
    const facility = async (fid, service) => {
      const f = await get(ref("facilities", fid));
      requireValue(f[service], "このサービスは停止中です。");
      return f;
    };
    const handle =
      action === "scan"
        ? scanFacilityTicket
        : Object.hasOwn(handlers, action)
          ? handlers[action]
          : null;
    if (!handle) throw Error("未対応の操作です。");
    return handle({
      db,
      uid,
      p,
      action,
      tx,
      get,
      ref,
      fresh,
      member,
      today,
      clock,
      jst,
      facility,
    });
  });
}
