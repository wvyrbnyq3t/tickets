export function minutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}
export function time(value: number) {
  return [Math.floor(value / 60), value % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
