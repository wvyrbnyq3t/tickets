import type {DocumentReference,DocumentData,Transaction} from "firebase-admin/firestore";

// 日別一覧には、施設や枠を追加で読まずに表示できる発券時点の情報を保存する。
export function dailyRef(user:DocumentReference,date:string,kind:string,id:string){
  return user.collection("tickets").doc(date).collection("items").doc(kind+"_"+id);
}
export function copyDaily(tx:Transaction,user:DocumentReference,source:DocumentReference,data:DocumentData){
  const kind=source.parent.id;
  tx.set(dailyRef(user,data.date,kind,source.id),{kind,id:source.id,data});
}
