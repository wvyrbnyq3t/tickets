// 文字列・枚数の入力エラーを画面に返す。最終的なアクセス制御は Rules が担当する。
export const fail = (message) => {
  throw Error(message);
};
export const requireValue = (condition, message) => {
  if (!condition) fail(message);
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
export const time = (value) => {
  requireValue(/^([01]\d|2[0-3]):[0-5]\d$/.test(value), "時刻が不正です。");
  return value;
};
export const minute = (value) =>
  Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
export const hhmm = (value) =>
  String(Math.floor(value / 60)).padStart(2, "0") +
  ":" +
  String(value % 60).padStart(2, "0");
export const integer = (v, min, max) => {
  requireValue(
    Number.isSafeInteger(v) && v >= min && v <= max,
    "数値が範囲外です。",
  );
  return v;
};
export const label = (s, max = 200) => {
  requireValue(
    typeof s === "string" && s.trim().length > 0 && s.length <= max,
    "入力内容を確認してください。",
  );
  return s.trim();
};
export const slotId = (f, d, t) => f + "_" + d + "_" + t.replace(":", "");

export const has = (v, choices) => {
  requireValue(choices.includes(v), "指定された値が不正です。");
  return v;
};
