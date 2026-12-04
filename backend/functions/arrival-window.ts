export function arrivalRestriction(date: string, start: string, today: string, clock: string) {
  const [hour, minute] = start.split(":").map(Number);
  const earliest = Math.max(0, hour * 60 + minute - 5);
  const opens = [Math.floor(earliest / 60), earliest % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
  if (date !== today) return "店舗への到着通知は利用日当日のみ可能です。";
  return clock < opens ? opens + "から「店舗に到着しました」を押せます。" : "";
}
