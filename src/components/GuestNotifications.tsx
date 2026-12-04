import {useCallback,useEffect,useRef,useState} from "react";
import type {DocumentData} from "firebase/firestore";
import type {createFirebaseAdapter} from "../features/firebase/adapter";
import {readyNotice,reminderWindow,upcomingNotice,type GuestNotice,type PlanKind,type ReminderPlan} from "../features/notifications/guest";
import "./GuestNotifications.css";

const kinds:PlanKind[]=["mobileOrders","firstComeTickets","lotteryTickets"];
type Adapter=ReturnType<typeof createFirebaseAdapter>;

export function GuestNotifications({uid,date,adapter,plans,openOrder}:{uid:string;date:string;adapter:Adapter;plans:Record<string,DocumentData[]>;openOrder:(id:string)=>void}){
  const storageKey="entry.guest-notices."+uid;
  const [history,setHistory]=useState<GuestNotice[]>(()=>{
    try{const saved=JSON.parse(localStorage.getItem(storageKey)??"null");return saved?.date===date && Array.isArray(saved.history)?saved.history:[];}catch{return [];}
  });
  const seen=useRef(new Set(history.map(n=>n.key)));
  const [queue,setQueue]=useState<GuestNotice[]>([]);
  const [error,setError]=useState("");
  const epoch=useVisibleEpoch();
  const dialog=useRef<HTMLDialogElement>(null);
  const emit=useCallback((notice:GuestNotice)=>{
    if(seen.current.has(notice.key))return;
    seen.current.add(notice.key);
    setHistory(list=>[notice,...list]);setQueue(list=>[...list,notice]);
  },[]);
  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify({date,history}));}catch{/* 履歴はこのセッション内で保持する。 */}},[storageKey,date,history]);
  useEffect(()=>adapter.watchReady(uid,date,orders=>{
    setError("");
    for(const item of orders){const notice=readyNotice(item as ReminderPlan);if(notice)emit(notice);}
  },()=>setError("準備完了のお知らせを取得できません。注文詳細で状況をご確認ください。")),[uid,date,adapter,emit]);

  useEffect(()=>{
    let active=true;
    const timers:number[]=[];
    // 本人の日別一覧を再利用し、通知時だけ最新の状態を確認する。
    for(const kind of kinds)for(const row of plans[kind]??[]){
      const plan=row as ReminderPlan,w=reminderWindow(kind,plan);
      if(!w || plan.date!==date || Date.now()>=w.start)continue;
      let checking=false;
      async function check(){
        if(!active || checking || document.hidden)return;
        const due=upcomingNotice(kind,plan,Date.now());
        if(!due || seen.current.has(due.key))return;
        checking=true;
        try{
          const latest=await adapter.noticePlan(uid,date,kind,plan.id);
          const notice=latest && upcomingNotice(kind,latest as ReminderPlan,Date.now());
          if(active && notice)emit(notice);
        }catch{if(active && Date.now()+15000<w!.start)timers.push(window.setTimeout(check,15000));}
        finally{checking=false;}
      }
      timers.push(window.setTimeout(check,Math.max(0,w.opens-Date.now())));
    }
    return ()=>{active=false;timers.forEach(clearTimeout);};
  },[uid,date,plans,adapter,emit,epoch]);
  const current=queue[0];
  const dismiss=useCallback(()=>setQueue(q=>q.slice(1)),[]);
  useEffect(()=>{if(!current)return;const timer=window.setTimeout(dismiss,9000);return ()=>clearTimeout(timer);},[current,dismiss]);
  function open(id:string){dialog.current?.close();openOrder(id);}
  return <section aria-label="来場者へのお知らせ">
    <button className="c-button" onClick={()=>dialog.current?.showModal()}>お知らせ（{history.length}件）</button>
    <dialog ref={dialog} className="p-notices__dialog" aria-label="当日のお知らせ"><h2>当日のお知らせ</h2>
      {error&&<p role="alert">{error}</p>}{!history.length&&<p>お知らせはありません。</p>}
      {history.map(n=><article key={n.key}><strong>{n.title}</strong><p>{n.message}</p>{n.orderId&&<button className="c-button" onClick={()=>open(n.orderId!)}>注文詳細</button>}</article>)}
      <button className="c-button" onClick={()=>dialog.current?.close()}>閉じる</button></dialog>
    <div role="status" aria-live="polite" aria-atomic="true" className="p-notices__live">{current&&<div key={current.key} className="p-notices__snack">
      <strong>{current.title}</strong><div>{current.message}</div>
      {current.orderId&&<button onClick={()=>{open(current.orderId!);dismiss();}}>注文詳細</button>}
      <button onClick={dismiss}>閉じる</button></div>}</div>
  </section>;
}
function useVisibleEpoch(){
  const [epoch,setEpoch]=useState(0);
  useEffect(()=>{const wake=()=>{if(!document.hidden)setEpoch(n=>n+1);};document.addEventListener("visibilitychange",wake);return ()=>document.removeEventListener("visibilitychange",wake);},[]);
  return epoch;
}
