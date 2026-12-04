import { useState, type FormEvent } from "react";
import { categoryOf, typesFor } from "../../../backend/functions/menu-options";
import { money, type Menu } from "../../features/orders/model";
import { photo } from "./ProductMenu";

async function readPhoto(file: File) {
  if (!file.type.startsWith("image/"))
    throw Error("画像ファイルを選択してください。");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext("2d")!
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.75);
  } finally {
    bitmap.close();
  }
}

export function MenuManager({
  items,
  save,
  remove,
}: {
  items: Menu[];
  save: (item: Menu) => unknown;
  remove: (item: Menu) => unknown;
}) {
  const [editing, setEditing] = useState<Menu | null>(null);
  const [deleting, setDeleting] = useState<Menu | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function open(item: Menu) {
    setEditing(item);
    setDeleting(null);
    setError("");
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editing || busy) return;
    const data = new FormData(e.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "").trim();
    const file = data.get("photo") as File;
    setBusy(true);
    setError("");
    try {
      const orderTypes = data.getAll("type").map(String);
      if (!orderTypes.length)
        throw Error("注文タイプを1つ以上選択してください。");
      if (field("category") === "ドリンク" && orderTypes.includes("set"))
        throw Error("ドリンク商品の注文タイプは単品を選択してください。");
      if (!field("name") || field("end") <= field("start"))
        throw Error("商品名と販売時間を確認してください。");
      const imageUrl = file?.size
        ? await readPhoto(file)
        : editing.imageUrl || photo(editing);
      const saved = await save({
        id: editing.id,
        name: field("name"),
        description: field("description"),
        category: field("category"),
        price: Number(field("price")),
        orderTypes,
        imageUrl,
        saleStart: field("start"),
        saleEnd: field("end"),
      });
      if (saved !== false) setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存できませんでした。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="p-menu-manager">
      <h2>メニュー管理</h2>
      {!editing && (
        <button
          className="c-button"
          onClick={() =>
            open({
              id: crypto.randomUUID(),
              name: "",
              description: "",
              price: 0,
            })
          }
        >
          メニューを追加
        </button>
      )}
      {editing ? (
        <form key={editing.id} onSubmit={submit}>
          <fieldset disabled={busy} className="l-form-grid">
            <legend>
              {items.some((i) => i.id === editing.id)
                ? "メニューを編集"
                : "メニューを追加"}
            </legend>
            <label className="c-field">
              商品名
              <input
                name="name"
                required
                maxLength={200}
                defaultValue={editing.name}
              />
            </label>
            <label className="c-field">
              カテゴリー
              <select name="category" defaultValue={categoryOf(editing)}>
                {["メイン", "サイド", "ドリンク"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="c-field">
              説明
              <textarea
                name="description"
                maxLength={1000}
                defaultValue={editing.description}
              />
            </label>
            <label className="c-field">
              商品写真
              <input type="file" name="photo" accept="image/*" />
            </label>
            <label className="c-field">
              単品価格（円）
              <input
                name="price"
                type="number"
                min="0"
                max="1000000"
                required
                defaultValue={editing.price}
              />
            </label>
            <fieldset>
              <legend>注文タイプ</legend>
              {[
                ["single", "単品"],
                ["set", "ドリンクセット（＋250円）"],
              ].map(([v, l]) => (
                <label key={v}>
                  <input
                    name="type"
                    type="checkbox"
                    value={v}
                    defaultChecked={typesFor(editing).includes(v)}
                  />
                  {l}
                </label>
              ))}
            </fieldset>
            <label className="c-field">
              販売開始時刻
              <input
                name="start"
                type="time"
                required
                defaultValue={editing.saleStart || "00:00"}
              />
            </label>
            <label className="c-field">
              販売終了時刻
              <input
                name="end"
                type="time"
                required
                defaultValue={editing.saleEnd || "23:59"}
              />
            </label>
            <div className="l-form-actions">
              <button type="button" onClick={() => setEditing(null)}>
                戻る
              </button>
              <button className="c-button c-button--primary">保存</button>
            </div>
          </fieldset>
        </form>
      ) : (
        items.map((i) => (
          <div className="p-order__row" key={i.id}>
            <div className="p-menu-manager__item">
              <img src={photo(i)} alt="" width="76" height="57" />
              <div>
                <strong>{i.name}</strong>
                <p>
                  {money(i.price)} · {i.saleStart || "00:00"}〜
                  {i.saleEnd || "23:59"}
                </p>
              </div>
            </div>
            <div>
              <button disabled={busy} onClick={() => open(i)}>
                編集
              </button>{" "}
              <button
                disabled={busy}
                onClick={() => {
                  setDeleting(i);
                  setError("");
                }}
              >
                削除
              </button>
            </div>
          </div>
        ))
      )}
      {!editing && !items.length && <p>登録されたメニューはありません。</p>}
      {deleting && (
        <div>
          <p>「{deleting.name}」を削除しますか？</p>
          <button disabled={busy} onClick={() => setDeleting(null)}>
            戻る
          </button>{" "}
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                if ((await remove(deleting)) !== false) setDeleting(null);
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "削除できませんでした。",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            削除を確定
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
