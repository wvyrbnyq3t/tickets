import {useState} from "react";
import type {accountGroups,Membership} from "../features/groups/accounts";
export function AccountGroups({api,uid,name,groups}:{api:ReturnType<typeof accountGroups>;uid:string;name:string;groups:Membership[]}){
 const [groupName,setName]=useState(""),[code,setCode]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 async function submit(action:()=>Promise<void>,success:string){setBusy(true);try{await action();setMessage(success)}catch(e){setMessage(e instanceof Error?e.message:"操作できませんでした。")}finally{setBusy(false)}}
 return <section><h2>同行グループ</h2><p>参加すると、メンバー全員がグループでの申込、取得した券のQR表示・キャンセルを行えます。</p>
 <fieldset disabled={busy}><form onSubmit={e=>{e.preventDefault();void submit(()=>api.create(uid,name,groupName),"グループを作成しました。")}}>
 <label>グループ名<input required maxLength={80} value={groupName} onChange={e=>setName(e.target.value)}/></label><button className="c-button">グループを作成</button></form>
 <form onSubmit={e=>{e.preventDefault();void submit(()=>api.join(uid,name,code),"グループに参加しました。")}}><label>招待コード<input required value={code} onChange={e=>setCode(e.target.value)}/></label><button className="c-button">参加する</button></form>
 {groups.map(g=><details key={g.groupId}><summary>{g.groupName}</summary><p>招待コード <code>{g.inviteCode}</code></p><button className="c-button" onClick={()=>void submit(()=>api.leave(g.groupId,uid),"グループを退出しました。")}>退出する</button></details>)}</fieldset><p role="status">{message}</p></section>
}
