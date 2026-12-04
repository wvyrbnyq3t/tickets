import { cancelTickets } from "./shared/cancelTickets.mjs";
import { scanFacilityTicket } from "./shared/scanFacilityTicket.mjs";
import { recordVisitorGroup } from "./operations/recordVisitorGroup.mjs";
import { changeOrderStatus } from "./mobile-order/changeOrderStatus.mjs";
import { changeAccess } from "./operations/changeAccess.mjs";
import { assign } from "./operations/assign.mjs";
import { saveFacility } from "./operations/saveFacility.mjs";
import { setServices } from "./operations/setServices.mjs";
import { deleteMenu } from "./mobile-order/deleteMenu.mjs";
import { setMenu } from "./mobile-order/setMenu.mjs";
import { setLotterySlot } from "./lottery/setLotterySlot.mjs";
import { setMobileSlot } from "./mobile-order/setMobileSlot.mjs";
import { setFirstComeHours } from "./first-come/setFirstComeHours.mjs";
import { setTimedHours } from "./timed-first-come/setTimedHours.mjs";
import { setMobileHours } from "./mobile-order/setMobileHours.mjs";
import { id, requireValue } from "./shared/validation.mjs";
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
export async function executeFirestore(db, uid, action, p, token) {
  const ref = (group, key) => doc(db, group, id(key));
  const fresh = (group) => doc(collection(db, group), id(token));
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
    const get = async (r) => {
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
