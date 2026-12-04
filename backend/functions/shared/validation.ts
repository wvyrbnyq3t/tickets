import { HttpsError } from "firebase-functions/v2/https";
export function fail(message: string, code: ConstructorParameters<typeof HttpsError>[0] = "failed-precondition"): never {
  throw new HttpsError(code, message);
};
export const requireValue = (condition: unknown, message: string, code?: ConstructorParameters<typeof HttpsError>[0]) => {
  if (!condition) fail(message, code);
};
export const id = (value: string) => {
  requireValue(
    typeof value === "string" && /^[\w-]{1,128}$/.test(value),
    "識別子が不正です。",
    "invalid-argument",
  );
  return value;
};
export const day = (value: string) => {
  const parsed = new Date(value + "T00:00:00Z");
  requireValue(
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().startsWith(value),
    "日付が不正です。",
  );
  return value;
};
export const integer = (v: number, min: number, max: number) => {
  requireValue(
    Number.isSafeInteger(v) && v >= min && v <= max,
    "数値が範囲外です。",
  );
  return v;
};
