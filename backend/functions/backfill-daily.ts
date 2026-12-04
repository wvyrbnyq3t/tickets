// 正本から当日の個人一覧を補完する。--apply を指定した場合だけ書き込む。
import {initializeApp} from "firebase-admin/app";
import {getFirestore,FieldPath} from "firebase-admin/firestore";
import {dailyRef} from "./shared/daily.ts";
const projectId=process.env.GCLOUD_PROJECT;
if(!projectId)throw Error("GCLOUD_PROJECT を指定してください。");
const date=process.argv.find(arg=>/^\d{4}-\d{2}-\d{2}$/.test(arg))??new Date(Date.now()+32400000).toISOString().slice(0,10);
initializeApp({projectId});
const db=getFirestore();
for(const kind of ["firstComeTickets","lotteryTickets","mobileOrders"]){
  let cursor="",count=0;
  for(;;){
    const q=db.collection(kind).where("date","==",date).orderBy(FieldPath.documentId()).limit(200);
    const page=await (cursor?q.startAfter(cursor):q).get();
    if(page.empty)break;
    for(const source of page.docs){
      if(process.argv.includes("--apply"))await db.runTransaction(async tx=>{
        const data=(await tx.get(source.ref)).data();
        if(!data)return;
        const user=db.collection("users").doc(data.userId);
        const dest=dailyRef(user,date,kind,source.id);
        if((await tx.get(dest)).exists)return;
        const venue=db.collection("facilities").doc(data.facilityId);
        const facilityName=data.facilityName??(await tx.get(venue)).get("name")??"施設";
        const slot=kind==="lotteryTickets"?(await tx.get(venue.collection("lotterySlots").doc(data.slotId))).data():undefined;
        const enriched={...data,facilityName,...(slot?{session:slot.session,title:slot.title??""}:{})};
        tx.set(dest,{kind,id:source.id,data:enriched});
        tx.set(source.ref,enriched);
        if(kind!=="mobileOrders")tx.set(venue.collection(kind).doc(source.id),enriched);
      });
      cursor=source.id;count++;
    }
  }
  console.log({date,kind,count});
}
