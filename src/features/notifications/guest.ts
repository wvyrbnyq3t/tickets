export type PlanKind = "mobileOrders" | "firstComeTickets" | "lotteryTickets";
export interface ReminderPlan {
  id: string; date: string; status: string; facilityName?: string;
  start?: string; end?: string; session?: string; timed?: boolean;
}
export interface GuestNotice { key:string; title:string; message:string; orderId?:string; }

export function reminderWindow(kind:PlanKind, plan:ReminderPlan){
  if(plan.status !== (kind==="mobileOrders"?"reserved":"issued"))return;
  const time=kind==="lotteryTickets"?plan.session:plan.start;
  if(!time)return;
  const start=Date.parse(plan.date+"T"+time+":00+09:00");
  if(!Number.isFinite(start))return;
  return {opens:start-5*60_000,start,time};
}
export function upcomingNotice(kind:PlanKind, plan:ReminderPlan, now:number):GuestNotice|undefined {
  const w=reminderWindow(kind,plan);
  if(!w || now<w.opens || now>=w.start)return;
  const label=kind==="mobileOrders"?"モバイルオーダー":kind==="lotteryTickets"?"抽選チケット":plan.timed?"時間指定先着チケット":"先着順チケット";
  return {key:kind+"/"+plan.id+"/"+w.start,title:label+"の利用時間が近づいています",
    message:[plan.facilityName,w.time+" 利用開始"].filter(Boolean).join("　"),orderId:kind==="mobileOrders"?plan.id:undefined};
}
export function readyNotice(plan:ReminderPlan):GuestNotice|undefined{
  if(plan.status!=="ready")return;
  return {key:"ready/"+plan.id,title:"商品の準備ができました！",message:[plan.facilityName,"店舗の受け取りカウンターへお越しください。"].filter(Boolean).join("　"),orderId:plan.id};
}
