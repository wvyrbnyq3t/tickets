import { requireValue, integer, id } from "../shared/validation.mjs";
import {
  categoryOf,
  typesFor,
  optionKey,
  onSale,
  setSurcharge,
} from "../menu-options.mjs";
// 確定時の価格・セット内容をスナップショットにする。
export async function snapshotCart(
  { ref, p, get },
  facilityId,
  slotStart,
  existing = [],
) {
  requireValue(
    Array.isArray(p.items) && p.items.length >= 1 && p.items.length <= 50,
    "商品を選択してください。",
  );
  const ids = new Set();
  const items = await Promise.all(
    p.items.map(async (row) => {
      const menuId = id(row.menuId),
        quantity = integer(row.quantity, 1, 99);
      const drinkId = row.drinkId == null ? null : id(row.drinkId);
      const variant = optionKey(menuId, drinkId);
      requireValue(!ids.has(variant), "商品が重複しています。");
      ids.add(variant);
      const menu = await get(ref("menus", menuId));
      requireValue(
        menu.facilityId === facilityId &&
          onSale(menu, slotStart) &&
          typesFor(menu).includes(drinkId ? "set" : "single"),
        "選択できない商品があります。",
      );
      const drink = drinkId ? await get(ref("menus", drinkId)) : null;
      if (drink)
        requireValue(
          categoryOf(menu) !== "ドリンク" &&
            categoryOf(drink) === "ドリンク" &&
            drink.facilityId === facilityId &&
            onSale(drink, slotStart),
          "選択できないセットドリンクです。",
        );
      const previous = existing.find(
        (i) => optionKey(i.menuId, i.drinkId) === variant,
      );
      const unitPrice =
        previous?.unitPrice ??
        integer(menu.price, 0, 1000000) + (drink ? setSurcharge : 0);
      return {
        menuId,
        drinkId,
        orderType: drink ? "set" : "single",
        productName: previous?.productName ?? menu.name,
        drinkName: previous?.drinkName ?? drink?.name ?? null,
        name:
          previous?.name ??
          (drink ? menu.name + " セット（" + drink.name + "）" : menu.name),
        unitPrice,
        quantity,
        subtotal: unitPrice * quantity,
      };
    }),
  );
  return { items, total: items.reduce((n, i) => n + i.subtotal, 0) };
}
