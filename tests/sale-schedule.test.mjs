import test from "node:test";
import assert from "node:assert/strict";
import { defaultSaleStart, saleStatus } from "../backend/functions/sale-schedule.mjs";

test("販売開始の初期値は前月の同日9時、同日がなければ月末", () => {
  assert.equal(defaultSaleStart("2027-01-15"), "2026-12-15T09:00");
  assert.equal(defaultSaleStart("2027-03-31"), "2027-02-28T09:00");
  assert.equal(defaultSaleStart("2028-03-31"), "2028-02-29T09:00");
});

test("予約販売は開始時刻から有効になり、一時停止が優先される", () => {
  const sale={status:"preOpen",scheduled:true,startsAt:"2026-11-25T09:00"};
  assert.equal(saleStatus(sale,"2026-11-25T08:59"),"preOpen");
  assert.equal(saleStatus(sale,"2026-11-25T09:00"),"open");
  assert.equal(saleStatus({...sale,status:"paused"},"2026-11-25T09:01"),"paused");
});
