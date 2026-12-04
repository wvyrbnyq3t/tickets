import {useId} from "react";
import {useRef} from "react";

export function GuestPlanNavigation({options,select}:{options:string[][];select:(id:string)=>void}){
  const titleId = useId();
  const sheet=useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="c-button c-button--primary" aria-haspopup="dialog" onClick={()=>sheet.current?.showModal()}>プランを追加する</button>
    <dialog ref={sheet} className="p-ticket-sheet" aria-labelledby={titleId}>
      <header><h2 id={titleId}>取得するプランを選択</h2><button type="button" className="c-button" onClick={()=>sheet.current?.close()}>閉じる</button></header>
      <div className="p-plan-options">{options.map(([id,label])=><button type="button" key={id} className="c-button" onClick={()=>{sheet.current?.close();select(id)}}>{label}</button>)}
      {!options.length&&<p>利用できるプランはありません。</p>}</div>
    </dialog>
  </>;
}
