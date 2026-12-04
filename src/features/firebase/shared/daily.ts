import {doc,type DocumentData,type DocumentReference,type Firestore,type Transaction} from "firebase/firestore";
export function copyDaily(db:Firestore,tx:Transaction,source:DocumentReference,data:DocumentData){
  const kind=source.parent.id;
  tx.set(doc(db,"users",data.userId,"tickets",data.date,"items",kind+"_"+source.id),{kind,id:source.id,data});
}
