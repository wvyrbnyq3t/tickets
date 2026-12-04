import {categoryOf,optionKey,setSurcharge,typesFor} from "../../../backend/functions/menu-options.mjs";
import type {Menu} from "../../types/orders";
export type {Menu,Line} from "../../types/orders";
export const money = (n: number) => n.toLocaleString("ja-JP") + "円";
export function menuOptions(menu:Menu[]):Menu[]{
 const options=new Map(menu.map(i=>[i.id,i]));
 const base=menu.filter(i=>!i.drinkId),drinks=base.filter(i=>categoryOf(i)==="ドリンク");
 for(const item of base.filter(i=>categoryOf(i)!=="ドリンク" && typesFor(i).includes("set")))for(const drink of drinks){
   const key=optionKey(item.id,drink.id);
   if(!options.has(key))options.set(key,{...item,category:categoryOf(item),id:key,productId:item.id,productName:item.name,drinkName:drink.name,drinkId:drink.id,name:item.name+" セット（"+drink.name+"）",price:item.price+setSurcharge});
 }
 return [...options.values()];
}
