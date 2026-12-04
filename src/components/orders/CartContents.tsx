import {money, type Line} from "../../features/orders/model";

export function cartGroups(lines:Line[]) {
  const groups = new Map<string,Line[]>();
  for (const line of lines) {
    const key = JSON.stringify([line.productId ?? line.id, Boolean(line.drinkId)]);
    const group = groups.get(key);
    if (group) group.push(line); else groups.set(key,[line]);
  }
  return [...groups.values()];
}
export function CartContents({lines,edit}:{lines:Line[];edit?:(group:Line[])=>void}) {
  return <>{cartGroups(lines).map(group=>{
    const first=group[0], name=first.drinkId ? (first.productName??first.name.replace(/ セット[（(].*[）)]$/,""))+" セット" : first.name;
    const summary=<><span className="p-order__row"><strong>{name} × {group.reduce((n,i)=>n+i.quantity,0)}</strong><strong>{money(group.reduce((n,i)=>n+i.price*i.quantity,0))}</strong></span>
      {first.drinkId && group.map(i=><span className="p-cart__drink" key={i.id}>{i.drinkName ?? i.name.match(/ セット[（(](.*)[）)]$/)?.[1] ?? i.drinkId} × {i.quantity}</span>)}</>;
    return edit?<button type="button" className="p-cart__edit" key={first.id} onClick={()=>edit(group)}>{summary}</button>:<div key={first.id}>{summary}</div>;
  })}<p className="p-order__row"><strong>合計金額</strong><strong>{money(lines.reduce((n,i)=>n+i.price*i.quantity,0))}</strong></p></>
}
export function CookingIndicator(){
  return <svg className="p-cooking-art" viewBox="0 0 120 72" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g className="p-cooking-art__steam"><path d="M35 29c-6-6 6-9 1-16m12 16c-6-7 7-10 2-19m12 19c-5-5 6-8 2-14"/></g>
    <g className="p-cooking-art__pan"><path d="M17 43h62c-2 11-12 17-28 17h-8c-14 0-23-6-26-17Zm61 1 25-10c4-2 6 3 2 5L79 49"/><path d="M25 40c4-5 11-5 15-1m6-1c3-6 11-7 16-2"/></g>
    <path d="M27 65h42"/>
  </svg>;
}
