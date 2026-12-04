import test from "node:test";
import assert from "node:assert/strict";
import {lottery} from "../lottery/lottery.ts";
import {issueGroup} from "../shared/issueGroup.ts";
import type {OperationContext} from "../context.ts";

// Firestoreに渡す書込み先と内容を記録し、発券方法ごとに両方の保存先を照合する。
function fixture(){
  const writes=new Map<string,unknown>();
  let serial=0;
  function ref(path:string):{id:string;path:string;parent:{id:string};collection:(k:string)=>ReturnType<typeof collection>}{
    return {id:path.split("/").at(-1)!,path,parent:{id:path.split("/").at(-2)!},collection:k=>collection(path+"/"+k)};
  }
  function collection(path:string){
    const q={doc:(id?:string)=>ref(path+"/"+(id??String(++serial))),where:()=>q,limit:()=>q};
    return q;
  }
  const slot={date:"2026-12-04",facilityId:"f",session:"13:00",start:"12:00",end:"12:10",issued:0,capacity:4,probability:100,timed:false};
  const ctx={tx:{create:(r:{path:string},data:unknown)=>writes.set(r.path,data),update:()=>{},set:(r:{path:string},data:unknown)=>writes.set(r.path,data),get:async()=>({empty:true,data:()=>undefined,docs:[]}),getAll:async()=>[{exists:false},{exists:false}]},db:{collection},
    ref:(k:string,id:string,f?:string)=>ref((f?"facilities/"+f+"/":"")+k+"/"+id),p:{facilityId:"f",groupId:"g",slotId:"s",expectedSlotId:"s",expectedTime:"12:00〜12:10"},
    today:slot.date,clock:"12:00",now:1,random:0,uid:"A",memberIds:["A","B"],names:new Map(),get:async()=>slot,
    facility:async()=>({kind:"shop",issueStart:"10:00",issueEnd:"17:00",timedConfig:{start:"10:00",end:"17:00"}})
  } as unknown as OperationContext;
  return {ctx,writes,slot};
}
for(const kind of ["lottery","firstCome","timed"]){
  test(kind+" のグループ発券は2人分の正本と施設控えを同じIDで保存する",async()=>{
    const {ctx,writes,slot}=fixture();
    slot.timed=kind==="timed";
    if(kind==="lottery")await lottery(ctx);else await issueGroup(ctx,slot.timed);
    const tickets=[...writes].filter(([key])=>/^(lotteryTickets|firstComeTickets)\//.test(key));
    assert.equal(tickets.length,2);
    for(const [key,data] of tickets){
      assert.deepEqual(writes.get("facilities/f/"+key),data);
      const [kind,id]=key.split("/");
      const uid=(data as {userId:string}).userId;
      assert.deepEqual(writes.get("users/"+uid+"/tickets/"+slot.date+"/items/"+kind+"_"+id),{kind,id,data});
    }
  });
}
