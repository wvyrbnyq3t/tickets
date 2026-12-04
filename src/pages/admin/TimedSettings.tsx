import {useState} from "react";
import {timedDefaults} from "../../../backend/functions/facility-types.mjs";
import {minutes,time} from "../../features/tickets/logic";
export type TimedConfig=typeof timedDefaults;
export function TimedSettings({config=timedDefaults,save,date}:{config?:TimedConfig;save:(c:TimedConfig,date:string)=>unknown;date?:string}){
 const [c,set]=useState(config),[day,setDay]=useState(date??""),[message,report]=useState(""),[busy,setBusy]=useState(false);
 return <section><h2>時間指定先着チケット設定</h2><form className="l-form-grid" onSubmit={async e=>{
   e.preventDefault();if(busy)return;
   if(c.start>=c.end||c.slotStart>=c.slotEnd||(minutes(c.slotEnd)-minutes(c.slotStart))%c.interval){report("発券時間と利用時間を確認し、利用時間は枠間隔の倍数にしてください。");return}
   setBusy(true);try{if(await save(c,day)!==false)report("設定を保存しました。")}catch(e){report(e instanceof Error?e.message:"保存できませんでした。")}finally{setBusy(false)}
 }}>
 {date&&<label className="c-field">対象日<input required type="date" value={day} onChange={e=>setDay(e.target.value)}/></label>}
 {([["start","発券開始時刻"],["end","発券終了時刻"],["slotStart","利用枠の開始時刻"],["slotEnd","利用枠の終了時刻"]] as const).map(([key,label])=><label key={key} className="c-field">{label}<input required type="time" value={c[key]} onChange={e=>{const v=e.target.value;set({...c,[key]:v,...(key==="slotStart"&&v?{slotEnd:time(Math.min(1439,minutes(v)+30))}:{})})}}/></label>)}
 {([["interval","発券枠の間隔（分）"],["capacity","各枠の発券上限枚数"]] as const).map(([key,label])=><label key={key} className="c-field">{label}<input type="number" required min={1} max={key==="interval"?1439:100000} value={c[key]||""} onChange={e=>set({...c,[key]:Number(e.target.value)})}/></label>)}
 <button className="c-button" disabled={busy}>設定を保存</button><p role="status">{message}</p></form></section>
}
