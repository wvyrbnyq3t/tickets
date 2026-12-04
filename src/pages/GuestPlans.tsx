import {Button} from "../components/Button";
import {useId} from "react";
import {ConfirmTicketCancellation} from "../components/tickets/ConfirmTicketCancellation";
import {GuestPlanNavigation} from "../components/GuestPlanNavigation";
import {TicketRail} from "../components/tickets/TicketRail";
import {QRCodeSVG} from "qrcode.react";
import type {Plan} from "../types/plan";
export type {Plan} from "../types/plan";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
function planKey(p:Plan) {
 return JSON.stringify([p.groupId??null,p.facilityId,p.date,p.time||p.id,p.ended,p.kind==="モバイルオーダー"?p.id:null]);
}
function TicketSheet({items,close}:{items:Plan[];close:()=>void}){
 const titleId = useId();
  const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[]);
 return <dialog ref={ref} className="p-ticket-sheet" aria-labelledby={titleId} onCancel={close}>
 <header><h2 id={titleId}>取得したチケット</h2><button className="c-button" onClick={close}>閉じる</button></header>
 <TicketRail>{items.map(p=><article key={p.id} className="p-ticket-sheet__ticket">
   {p.code&&!p.ended&&<QRCodeSVG value={p.code} size={176} marginSize={4} title="施設利用チケットのQRコード"/>}
   <dl>
     <dt>利用者</dt><dd>{p.owner}</dd><dt>施設名</dt><dd>{p.facility}</dd>
     <dt>利用時間</dt><dd>{p.date}　{p.time}</dd>
   </dl>
   {p.ended && <p>{p.state}</p>}
 </article>)}</TicketRail></dialog>
}
export function GuestPlans({plans,cancel,options,selectPage,openOrder,prepareOptions}:{prepareOptions:()=>Promise<void>;openOrder:(id:string)=>void;options:string[][];selectPage:(id:string)=>void;plans:Plan[];cancel:(items:Plan[])=>Promise<unknown>|void}){
 const [params,setParams]=useSearchParams();
 const [sheet,setSheet]=useState(""),[choosing,choose]=useState(false),[ids,select]=useState<string[]>([]),[error,fail]=useState(""),[busy,wait]=useState(false);
 const rows=new Map<string,Plan[]>();
 for(const p of plans){const k=planKey(p);const group=rows.get(k);if(group)group.push(p);else rows.set(k,[p]);}
 const key=params.get("plan"),items=key?rows.get(key):undefined,first=items?.[0];
 function open(k:string,replace=false){choose(false);select([]);fail("");setParams(prev=>{const next=new URLSearchParams(prev);if(k)next.set("plan",k);else next.delete("plan");return next},{replace});}
 const sheetItems=rows.get(sheet);
 const modal=sheetItems && !sheetItems[0].ended &&<TicketSheet items={sheetItems} close={()=>setSheet("")}/>;
 async function confirm(){if(busy||!items)return;const selected=items.filter(p=>ids.includes(p.id));if(!selected.length)return;
 wait(true);fail("");try{await cancel(selected);if(selected.length===items.length)open("",true);else {choose(false);select([])}}catch(e){fail(e instanceof Error?e.message:"キャンセルできませんでした。")}finally{wait(false)}}
 if(key)return <section className="p-plan-detail"><button disabled={busy} className="c-button" onClick={()=>open("",true)}>プラン一覧へ</button>
 <h2>{choosing?"キャンセルするチケットを選択":"プラン詳細"}</h2>{first&&items?<><h3>{first.facility}</h3><p>{first.date}　{first.time}</p>
 {choosing && items.some(p=>p.kind==="先着順チケット"||p.kind==="時間指定先着チケット") && (
   <div className="l-form-actions" role="group" aria-label="キャンセル対象の一括選択">
     <button type="button" className="c-button" disabled={busy||items.every(p=>ids.includes(p.id))}
       onClick={()=>select(items.map(p=>p.id))}>すべて選択</button>
     <button type="button" className="c-button" disabled={busy||!ids.length}
       onClick={()=>select([])}>選択解除</button>
   </div>
 )}
 {items.map(p=><div className="c-list-item" key={p.id}>{choosing?<label><input type="checkbox" disabled={busy} checked={ids.includes(p.id)} onChange={e=>select(e.target.checked?[...ids,p.id]:ids.filter(id=>id!==p.id))}/> {p.owner}　{p.kind}　{p.id}</label>:<><strong>{p.kind}　{p.state}</strong><p>{p.owner}　{p.detail}　{p.id}</p></>}</div>)}
 {!first.ended && first.kind!=="モバイルオーダー"&&<div className="p-plan-detail__actions">{choosing?<><button disabled={busy} className="c-button" onClick={()=>{choose(false);select([]);fail("")}}>戻る</button>{items.some(p=>ids.includes(p.id)&&p.kind!=="抽選チケット") || !ids.length ? <ConfirmTicketCancellation facility={first.facility} schedule={first.date+"　"+first.time} count={items.filter(p=>ids.includes(p.id)).length} busy={busy} onConfirm={confirm}/> : <button className="c-button c-button--primary" disabled={busy||!ids.length} onClick={confirm}>キャンセルする</button>}</>:<><button className="c-button" onClick={()=>choose(true)}>キャンセル</button><Button size="sm" className="c-button--primary" onClick={()=>setSheet(key)}>チケットを表示する</Button></>}</div>}
 {error&&<p role="alert">{error}</p>}</>:<p>このプランに表示できるチケットはありません。</p>}{modal}</section>;
 return <>
 <h2>取得したプラン</h2><GuestPlanNavigation prepare={prepareOptions} options={options} select={selectPage}/><button className="c-button" onClick={()=>selectPage("history")}>注文履歴</button>{[false,true].map(ended=>{
 const groups=[...rows].filter(([,g])=>g[0].ended===ended).sort(([,a],[,b])=>(a[0].date+a[0].time).localeCompare(b[0].date+b[0].time)*(ended?-1:1));
 return <section key={String(ended)}><h3>{ended?"終了したプラン":"これからのプラン"}</h3>
 {!groups.length&&<p>該当するプランはありません。</p>}
 {groups.map(([k,g])=><PlanCard key={k} g={g} open={()=>g[0].kind==="モバイルオーダー"?openOrder(g[0].id):open(k)} show={()=>setSheet(k)}/>)}</section>})}{modal}</>
}

function PlanCard({g,open,show}:{g:Plan[];open:()=>void;show:()=>void}){
 return <article className="p-plan-group"><button className="p-plan-group__link" onClick={open}><small>{[...new Set(g.map(p=>p.kind))].join("・")}</small><strong>{g[0].facility}</strong><span>{g[0].time}　›</span></button>
 {!g[0].ended && g[0].kind!=="モバイルオーダー"&&<Button size="sm" onClick={show}>チケットを表示する</Button>}</article>;
}
