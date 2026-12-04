export const setSurcharge = 250;
export function categoryOf(item) {
    if (item.category)
        return item.category;
    if (/コーヒー|ティー|紅茶|レモネード|ジュース|ソーダ|ドリンク|コーラ|ウーロン茶/.test(item.name ?? ""))
        return "ドリンク";
    if (/ポテト|チキン|サラダ/.test(item.name ?? ""))
        return "サイド";
    return "メイン";
}
export function optionKey(id, drinkId) {
    return drinkId ? JSON.stringify([id, drinkId]) : id;
}
export function typesFor(item) {
    return item.orderTypes ?? (categoryOf(item) === "ドリンク" ? ["single"] : ["single", "set"]);
}
export function onSale(item, slotStart) {
    return item.active !== false && (!item.saleStart || slotStart >= item.saleStart)
        && (!item.saleEnd || slotStart < item.saleEnd);
}
