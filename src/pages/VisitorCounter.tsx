import { useRef, useState } from "react";

export interface VisitorGroup { userId:string; date:string; count:number }
interface Props {
  clock:string; date:string; userId:string; groups:VisitorGroup[];
  record:(count:number,id:string)=>Promise<unknown>|void;
}
export function VisitorCounter({clock,date,userId,groups,record}:Props){
  const key="entry:count-draft:"+userId+":"+date;
  const [count,setCount]=useState(()=>Number(sessionStorage.getItem(key))||0);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const lock=useRef(false);
  const today=groups.filter(g=>g.userId===userId && g.date===date);
  function change(n:number){
    setCount(n);sessionStorage.setItem(key,String(n));
    sessionStorage.removeItem(key+":request");setError("");
  }
  async function save(){
    if(lock.current || count<1)return;
    lock.current=true;setBusy(true);setError("");
    try{
      const id=sessionStorage.getItem(key+":request")||crypto.randomUUID();
      sessionStorage.setItem(key+":request",id);
      await record(count,id);
      change(0);
    }catch(e){setError(e instanceof Error?e.message:"記録できませんでした。");}
    finally{lock.current=false;setBusy(false);}
  }
  return <section className="p-visitor-counter" aria-label="来場者カウント">
    <dl><div><dt>現在時刻</dt><dd>{clock}</dd></div><div><dt>合計人数</dt><dd>{today.reduce((sum,g)=>sum+g.count,0)} <small>人</small></dd></div><div><dt>グループカウント</dt><dd>{today.length} <small>組</small></dd></div></dl>
    <button className="p-visitor-counter__tap" aria-label={'このグループに1人追加、現在'+count+'人'} disabled={busy} onClick={()=>change(count+1)}>{count}</button>
    {error&&<p role="alert">{error}</p>}
    <div className="p-visitor-counter__actions"><button className="c-button" disabled={busy||!count} onClick={()=>change(count-1)}>1人減らす</button><button className="c-button c-button--primary" disabled={busy||!count} onClick={save}>{busy?"記録中…":"記録する"}</button></div>
  </section>;
}
