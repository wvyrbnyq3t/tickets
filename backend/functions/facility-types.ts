export const kindLabels={attraction:"アトラクション",entertainment:"エンターテイメント",restaurant:"レストラン",shop:"ショップ"};
export function kindOf(f: { kind?: string; id?: string; mobile?: boolean; mobileOrder?: boolean; lottery?: boolean }) {
  return f.kind ?? (["cafe","deli"].includes(f.id ?? "") || f.mobile || f.mobileOrder ? "restaurant" : f.id==="stage" || f.lottery ? "entertainment" : "attraction");
}
export const timedDefaults={start:"10:00",end:"17:00",slotStart:"12:00",slotEnd:"12:30",capacity:4,interval:10};
