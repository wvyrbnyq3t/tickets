import {test} from "node:test";
import assert from "node:assert/strict";
import {upcomingNotice,readyNotice} from "../src/features/notifications/guest.ts";
const plan={id:"1",date:"2026-12-04",start:"12:00",session:"14:00",status:"issued"};
const start=Date.parse("2026-12-04T12:00:00+09:00");
test("JSTの利用開始5分前から開始直前まで通知",()=>{
  assert(!upcomingNotice("firstComeTickets",plan,start-300001));
  assert(upcomingNotice("firstComeTickets",plan,start-300000));
  assert(!upcomingNotice("firstComeTickets",plan,start));
  assert(!upcomingNotice("firstComeTickets",{...plan,status:"canceled"},start-1));
});
test("抽選は公演時刻、注文は予約時刻を参照",()=>{
  assert(!upcomingNotice("lotteryTickets",plan,start-1));
  assert(upcomingNotice("lotteryTickets",plan,start+7200000-1));
  assert(upcomingNotice("mobileOrders",{...plan,status:"reserved"},start-1));
  assert(!upcomingNotice("mobileOrders",{...plan,status:"arrived"},start-1));
});
test("準備完了は利用時間通知と独立した注文単位の通知",()=>{
  assert.equal(readyNotice({...plan,status:"ready"})?.key,"ready/1");
  assert(!readyNotice({...plan,status:"completed"}));
});
