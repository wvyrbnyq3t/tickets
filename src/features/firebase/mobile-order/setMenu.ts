import type { OperationContext } from "../context.ts";
import { requireValue, time, integer, label } from "../shared/validation.ts";
import {
  categoryOf,
  typesFor,
} from "../../../../backend/functions/menu-options.ts";
// 商品の販売条件と単品価格を保存する。
export async function setMenu({ p, tx, ref, fresh, facility }: OperationContext) {
  await facility(p.facilityId, "mobileOrder");
  const r = p.menuId ? ref("menus", p.menuId) : fresh("menus"),
    existing = (await tx.get(r)).data();
  requireValue(
    !existing || existing.facilityId === p.facilityId,
    "担当外の商品です。",
  );
  const saleStart = time(p.saleStart ?? "00:00"),
    saleEnd = time(p.saleEnd ?? "23:59");
  const orderTypes = typesFor(p);
  requireValue(
    saleStart < saleEnd &&
      Array.isArray(orderTypes) &&
      orderTypes.length > 0 &&
      orderTypes.every(
        (t) => t === "single" || (t === "set" && categoryOf(p) !== "ドリンク"),
      ),
    "販売時間と注文タイプを確認してください。",
  );
  const imageUrl = p.imageUrl || "";
  requireValue(
    typeof imageUrl === "string" &&
      imageUrl.length <= 500000 &&
      (!imageUrl ||
        /^(https:\/\/|\/menu\/|data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$)/.test(
          imageUrl,
        )),
    "商品写真を確認してください。",
  );
  tx.set(r, {
    saleStart,
    saleEnd,
    orderTypes,
    facilityId: p.facilityId,
    name: label(p.name),
    description: p.description ? label(p.description, 1000) : "",
    category: p.category ? label(p.category) : categoryOf({ name: p.name }),
    imageUrl,
    price: integer(p.price, 0, 1000000),
    active: p.active !== false,
  });
  return { id: r.id };
}
