import {saveSingleOrder} from "./mobile-order/singleOrder";
import {accountGroups} from "../groups/accounts";
import { executeFirestore } from "./direct.ts";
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
  getDocFromServer, getDocsFromServer, limit,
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
      if((action==="reserveOrder" || action==="editOrder") && Array.isArray(payload.items)
        && payload.items.length===1 && payload.items[0]?.drinkId==null){
        if(!auth.currentUser)throw Error("ログインしてください。");
        const result=await saveSingleOrder(db,auth.currentUser.uid,action,payload,token);
        if(result){pending.delete(key);return result as Record<string,unknown>;}
      }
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
          "unavailable","deadline-exceeded","unknown",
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
  const nested = new Set(["firstComeSlots","lotterySlots","mobileOrderTimeSlots","menus","queueCounters","queuePositions"]);
  const source = (group: RecordSet, filters: readonly FieldFilter[], facilityId?: string) =>
    query(facilityId ? collection(db,"facilities",facilityId,group) : collection(db,group),
      ...filters.map(f=>where(f.field,"==",f.value)));
  return {
    async hasActiveMenu(fid:string){
      const snap=await getDocsFromServer(query(collection(db,"facilities",fid,"menus"),where("active","==",true),limit(1)));
      return !snap.empty;
    },
    async daily(uid:string,date:string){
      const snapshot=await getDocsFromServer(collection(db,"users",uid,"tickets",date,"items"));
      const rows:Record<string,DocumentData[]>={};
      for(const entry of snapshot.docs){
        const {kind,id,data}=entry.data();
        (rows[kind]??=[]).push({...data,id});
      }
      return rows;
    },
    watchReady(uid:string,date:string,next:(rows:DocumentData[])=>void,error:(e:Error)=>void){
      const items=collection(db,"users",uid,"tickets",date,"items");
      return onSnapshot(query(items,where("data.status","==","ready")), {includeMetadataChanges:true},snap=>{
        if(!snap.metadata.fromCache)next(snap.docs.filter(d=>d.get("kind")==="mobileOrders").map(d=>({...d.get("data"),id:d.get("id")})));
      },error);
    },
    async noticePlan(uid:string,date:string,kind:string,id:string){
      const item=await getDocFromServer(doc(db,"users",uid,"tickets",date,"items",kind+"_"+id));
      return item.exists()?{...item.get("data"),id}:undefined;
    },
    watchOrder(id:string,next:(rows:DocumentData[])=>void,error:(e:Error)=>void){
      return onSnapshot(doc(db,"mobileOrders",id),s=>next(s.exists()?[{...s.data(),id}]:[]),error);
    },
    watchAhead(fid:string,sequence:number,next:(rows:DocumentData[])=>void,error:(e:Error)=>void){
      return onSnapshot(query(collection(db,"facilities",fid,"queuePositions"),where("sequence","<",sequence)),
        s=>next(s.docs.map(d=>d.data())),error);
    },
    groups:accountGroups(db),
    async refresh(group: RecordSet, filters: readonly FieldFilter[]) {
      const facility = filters.find(f=>f.field==="facilityId");
      const ids = !nested.has(group) ? [undefined] : facility ? [facility.value] :
        (await getDocsFromServer(collection(db,"facilities"))).docs.map(d=>d.id);
      const snaps = await Promise.all(ids.map(id=>getDocsFromServer(source(group,filters,id))));
      return snaps.flatMap(s=>s.docs.map(d=>({...d.data(),id:d.id})));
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
      const listen = (fid: string | undefined, cb: typeof next) =>
        onSnapshot(source(group,filters,fid),snap=>cb(snap.docs.map(d=>({...d.data(),id:d.id}))),error);
      const assigned = filters.find(f=>f.field==="facilityId");
      if(assigned && ["firstComeTickets","lotteryTickets"].includes(group))return listen(assigned.value,next);
      if(!nested.has(group)) return listen(undefined,next);
      const facility = filters.find(f=>f.field==="facilityId");
      if(facility) return listen(facility.value,next);
      // 全施設の一覧だけは、登録・削除に合わせて施設別の購読を追加・解除する。
      const stops = new Map<string,()=>void>();
      const lists = new Map<string,DocumentData[]>();
      const emit = ()=>next(Array.from(lists.values()).flat());
      const stop = onSnapshot(collection(db,"facilities"),snap=>{
        for(const change of snap.docChanges()){
          const id=change.doc.id;
          if(change.type==="removed"){stops.get(id)?.();stops.delete(id);lists.delete(id);}
          if(change.type==="added")stops.set(id,listen(id,rows=>{lists.set(id,rows);emit();}));
        }
        emit();
      },error);
      return ()=>{stop();stops.forEach(cancel=>cancel());};
    },
  };
}
