import {useId,useState} from "react";
import {useRef} from "react";

export function GuestPlanNavigation({options,select,prepare}:{prepare:()=>Promise<void>;options:string[][];select:(id:string)=>void}){
  const titleId = useId();
  const sheet=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  async function open(){setBusy(true);setError("");try{await prepare();sheet.current?.showModal();}catch{setError("施設を読み込めませんでした。再度お試しください。");}finally{setBusy(false);}}
  return <>
    <button type="button" className="c-button c-button--primary" aria-haspopup="dialog" disabled={busy} onClick={open}>プランを追加する</button>
    {error&&<p role="alert">{error}</p>}
    <dialog ref={sheet} className="p-ticket-sheet" aria-labelledby={titleId}>
      <header><h2 id={titleId}>取得するプランを選択</h2><button type="button" className="c-button" onClick={()=>sheet.current?.close()}>閉じる</button></header>
      <div className="p-plan-options">{options.map(([id,label])=><button type="button" key={id} className="c-button" onClick={()=>{sheet.current?.close();select(id)}}>{label}</button>)}
      {!options.length&&<p>利用できるプランはありません。</p>}</div>
    </dialog>
  </>;
}
