import { HttpsError } from "firebase-functions/v2/https";
export const fail = (message, code = "failed-precondition") => {
  throw new HttpsError(code, message);
};
export const requireValue = (condition, message, code) => {
  if (!condition) fail(message, code);
};
export const id = (value) => {
  requireValue(
    typeof value === "string" && /^[\w-]{1,128}$/.test(value),
    "識別子が不正です。",
    "invalid-argument",
  );
  return value;
};
export const day = (value) => {
  const parsed = new Date(value + "T00:00:00Z");
  requireValue(
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(parsed.getTime()) &&
      parsed.toISOString().startsWith(value),
    "日付が不正です。",
  );
  return value;
};
export const integer = (v, min, max) => {
  requireValue(
    Number.isSafeInteger(v) && v >= min && v <= max,
    "数値が範囲外です。",
  );
  return v;
};
