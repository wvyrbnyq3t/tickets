type Facility={id:string;name:string;place?:string};
export function FacilityPicker({facilities,open}:{facilities:Facility[];open:(id:string)=>void}){
 return <section><h1>担当施設を選択</h1>{facilities.length===0 && <p>担当施設が設定されていません。</p>}
 {facilities.map(f=><button type="button" className="c-facility-row" key={f.id} onClick={()=>open(f.id)}><span><strong>{f.name}</strong><small>{f.place}</small></span></button>)}</section>;
}
