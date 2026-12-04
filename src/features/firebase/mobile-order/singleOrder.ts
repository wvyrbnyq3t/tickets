import {copyDaily} from "../shared/daily.ts";
import {doc,runTransaction,serverTimestamp,type Firestore,type DocumentData} from "firebase/firestore";
import {integer,id,requireValue} from "../shared/validation.ts";
import {onSale,typesFor} from "../../../../backend/functions/menu-options.ts";

// 単品1種類なら、商品・時間枠・合計をRulesでも個別に照合できる。
export async function saveSingleOrder(db:Firestore,uid:string,action:string,p:DocumentData,token:string){
  const [row]=p.items;
  const quantity=integer(row.quantity,1,99);
  const editing=action==="editOrder";
  const receipt=doc(db,"users",uid,"orderRequests",id(token));
  const order=doc(db,"mobileOrders",editing?id(p.id):id(token));
  return runTransaction(db,async tx=>{
    const prior=await tx.get(receipt);
    if(prior.exists())return {id:prior.get("orderId") as string};
    const old=editing?(await tx.get(order)).data():undefined;
    if(editing){
      requireValue(old?.userId===uid && old.status==="reserved","来店待ちの本人の注文を選択してください。");
      if(old.items.length!==1)return null;
    }
    const fid=id(old?.facilityId??p.facilityId),slotId=id(old?.slotId??p.slotId);
    const slot=doc(db,"facilities",fid,"mobileOrderTimeSlots",slotId);
    const menu=(await tx.get(doc(db,"facilities",fid,"menus",id(row.menuId)))).data();
    const booking=editing?old:(await tx.get(slot)).data();
    requireValue(menu && booking && onSale(menu,booking.start) && typesFor(menu).includes("single"),"この商品を注文できません。");
    const previous=old?.items[0];
    const saved=previous?.menuId===row.menuId && previous.drinkId===null ? previous : undefined;
    const price=saved?.unitPrice??menu.price,name=saved?.productName??menu.name;
    const total=price*quantity;
    const items=[{menuId:row.menuId,drinkId:null,drinkName:null,orderType:"single",productName:name,name:saved?.name??name,unitPrice:price,quantity,subtotal:total}];
    if(editing){tx.update(order,{items,total});copyDaily(db,tx,order,{...old,items,total});}
    else {
      const profile=(await tx.get(doc(db,"users",uid))).data();
      const people=integer(p.people??1,1,99);
      requireValue(booking.enabled && booking.withinHours!==false && booking.reserved+people<=booking.capacity,"この枠は受付できません。");
      const venue=await tx.get(doc(db,"facilities",fid));
      const data={facilityName:venue.get("name")??"",orderId:order.id,facilityId:fid,userId:uid,userName:profile?.displayName??"ゲスト",slotId,date:booking.date,start:booking.start,end:booking.end,people,items,total,status:"reserved",createdAt:Date.now(),arrivedAt:null,queueSequence:null,readyAt:null,completedAt:null,canceledAt:null};
      tx.set(order,data);copyDaily(db,tx,order,data);
      tx.update(slot,{reserved:booking.reserved+people,lastReservedOrder:order.id});
    }
    tx.set(receipt,{orderId:order.id,createdAt:serverTimestamp()});
    return {id:order.id};
  });
}
