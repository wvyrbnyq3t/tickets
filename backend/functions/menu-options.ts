interface MenuOptions { name?: string; category?: string; orderTypes?: string[]; active?: boolean; saleStart?: string; saleEnd?: string }
export const setSurcharge = 250;
export function categoryOf(item: MenuOptions) {
  if (item.category) return item.category;
  if (/コーヒー|ティー|紅茶|レモネード|ジュース|ソーダ|ドリンク|コーラ|ウーロン茶/.test(item.name ?? "")) return "ドリンク";
  if (/ポテト|チキン|サラダ/.test(item.name ?? "")) return "サイド";
  return "メイン";
}
export function optionKey(id: string, drinkId?: string | null) {
  return drinkId ? JSON.stringify([id, drinkId]) : id;
}

export function typesFor(item: MenuOptions) {
  return item.orderTypes ?? (categoryOf(item) === "ドリンク" ? ["single"] : ["single", "set"]);
}

export function onSale(item: MenuOptions, slotStart: string) {
  return item.active !== false && (!item.saleStart || slotStart >= item.saleStart)
    && (!item.saleEnd || slotStart < item.saleEnd);
}
