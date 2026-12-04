import { CartContents } from "../../components/orders/CartContents";
import { useSearchParams } from "react-router-dom";
import { useEffect, useId, useRef, useState } from "react";
import { QuantityStepper } from "../../components/QuantityStepper";
import {
  categoryOf,
  optionKey,
  setSurcharge,
  typesFor,
} from "../../../backend/functions/menu-options";
import {
  menuOptions,
  money,
  type Line,
  type Menu,
} from "../../features/orders/model";
export function photo(item: Menu) {
  return item.imageUrl || import.meta.env.BASE_URL + "menu/plate.webp";
}
export function ProductMenu({
  menu,
  counts,
  onChange,
  onDetail,
}: {
  menu: Menu[];
  counts: Record<string, number>;
  onChange: (key: string, n: number) => void;
  onDetail: (open: boolean) => void;
}) {
  const [id, setId] = useState(""),
    [type, setType] = useState("single"),
    [selections, setSelections] = useState<string[]>([]),
    [quantity, setQuantity] = useState(0),
    [notice, setNotice] = useState("");
  const [params, setParams] = useSearchParams();
  const editingKey = params.get("cartItem");
  function setEditRoute(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("cartItem", value);
    else next.delete("cartItem");
    setParams(next, { replace: !value });
  }
  const sheet = useRef<HTMLDialogElement>(null),
    titleId = useId();
  const [original, setOriginal] = useState<Line[]>([]);
  const base = menu.filter((i) => !i.drinkId),
    item = base.find((i) => i.id === id);
  const options = menuOptions(menu);
  const drinks = base.filter((i) => categoryOf(i) === "ドリンク"),
    cart = options.filter((i) => counts[i.id] > 0);
  const categories = [...new Set(base.map((i) => String(categoryOf(i))))];
  function open(i: Menu) {
    setOriginal([]);
    setId(i.id);
    setType(typesFor(i).includes("single") ? "single" : "set");
    setSelections([]);
    setQuantity(0);
    setNotice("");
    onDetail(true);
  }
  function loadEdit(group: Line[]) {
    const first = group[0];
    sheet.current?.close();
    setOriginal(group);
    setId(first.productId ?? first.id);
    setType(first.drinkId ? "set" : "single");
    setQuantity(group.reduce((n, i) => n + i.quantity, 0));
    setSelections(
      group.flatMap((i) => Array<string>(i.quantity).fill(i.drinkId ?? "")),
    );
    setNotice("");
    onDetail(true);
  }
  const cartLines = cart.map((i) => ({ ...i, quantity: counts[i.id] }));
  const total = cartLines.reduce((n, i) => n + i.quantity * i.price, 0);
  useEffect(() => {
    if (editingKey) {
      const first = cartLines.find((i) => i.id === editingKey);
      if (first)
        loadEdit(
          cartLines.filter(
            (i) =>
              (i.productId ?? i.id) === (first.productId ?? first.id) &&
              !!i.drinkId === !!first.drinkId,
          ),
        );
    } else if (original.length) {
      setId("");
      setOriginal([]);
      onDetail(false);
    }
  }, [editingKey]);
  function close() {
    if (editingKey) setEditRoute("");
    setId("");
    setOriginal([]);
    onDetail(false);
  }
  if (item) {
    const isSet = type === "set";
    const additions = new Map<string, number>();
    let subtotal = 0;
    let complete = true;
    for (let index = 0; index < quantity; index++) {
      const drinkId = isSet ? selections[index] : "";
      const key = optionKey(id, drinkId);
      const option = options.find((o) => o.id === key);
      if (!option || (isSet && !drinks.some((d) => d.id === drinkId)))
        complete = false;
      additions.set(key, (additions.get(key) ?? 0) + 1);
      subtotal +=
        isSet && !drinkId
          ? item.price + setSurcharge
          : (option?.price ?? item.price);
    }
    const valid =
      typesFor(item).includes(type) &&
      (quantity > 0 || original.length > 0) &&
      complete &&
      [...additions].every(
        ([key, n]) =>
          (counts[key] ?? 0) -
            (original.find((i) => i.id === key)?.quantity ?? 0) +
            n <=
          99,
      );
    function changeQuantity(next: number) {
      setQuantity(next);
      setSelections((previous) => previous.slice(0, next));
    }
    function add() {
      if (!valid) return;
      for (const key of new Set([
        ...original.map((i) => i.id),
        ...additions.keys(),
      ]))
        onChange(
          key,
          (counts[key] ?? 0) -
            (original.find((i) => i.id === key)?.quantity ?? 0) +
            (additions.get(key) ?? 0),
        );
      setNotice(
        original.length
          ? "カートを更新しました。"
          : item!.name +
              (isSet ? "のセット" : "") +
              "を" +
              quantity +
              "点追加しました。",
      );
      close();
    }
    return (
      <section className="p-product">
        <button type="button" className="c-button" onClick={close}>
          商品一覧へ戻る
        </button>
        <img className="p-product__photo" src={photo(item)} alt="" />
        <h2>{item.name}</h2>
        <p>{item.description}</p>
        <fieldset>
          <legend>注文タイプ</legend>
          {typesFor(item).includes("single") && (
            <label>
              <input
                type="radio"
                name="order-type"
                checked={type === "single"}
                onChange={() => setType("single")}
              />
              単品　{money(item.price)}
            </label>
          )}
          {typesFor(item).includes("set") &&
            categoryOf(item) !== "ドリンク" &&
            drinks.length > 0 && (
              <label>
                <input
                  type="radio"
                  name="order-type"
                  checked={type === "set"}
                  onChange={() => setType("set")}
                />
                ドリンクセット　＋{money(setSurcharge)}
              </label>
            )}
        </fieldset>
        <h3>数量</h3>
        <QuantityStepper
          label={item.name + "の数量"}
          value={quantity}
          min={0}
          max={99}
          onChange={changeQuantity}
        />
        {isSet && (quantity > 0 || original.length > 0) && (
          <fieldset>
            <legend>セットドリンク</legend>
            {Array.from({ length: quantity }, (_, index) => (
              <label key={index} className="c-field">
                {index + 1}セット目のドリンク
                <select
                  value={selections[index] ?? ""}
                  onChange={(e) => {
                    const drinkId = e.target.value;
                    setSelections((previous) => {
                      const next = [...previous];
                      next[index] = drinkId;
                      return next;
                    });
                  }}
                >
                  <option value="">選択してください</option>
                  {drinks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
        )}
        <p aria-live="polite">
          小計　<strong>{money(subtotal)}</strong>
        </p>
        <p>
          注文合計　
          <strong>
            {money(
              total -
                original.reduce((n, i) => n + i.price * i.quantity, 0) +
                subtotal,
            )}
          </strong>
        </p>
        <button
          className="c-button c-button--primary"
          disabled={!valid}
          onClick={add}
        >
          {original.length
            ? quantity
              ? "変更を保存"
              : "商品を削除"
            : "カートに追加"}
        </button>
      </section>
    );
  }
  return (
    <>
      {!base.length && <p>この利用時間に注文できる商品はありません。</p>}
      {notice && <p role="status">{notice}</p>}
      {categories.map((c) => (
        <section key={c}>
          <h2>{c}</h2>
          <div className="p-menu-grid">
            {base
              .filter((i) => categoryOf(i) === c)
              .map((i) => (
                <button
                  type="button"
                  className="p-menu-grid__product"
                  disabled={!typesFor(i).includes("single") && !drinks.length}
                  key={i.id}
                  onClick={() => open(i)}
                >
                  <img src={photo(i)} alt="" loading="lazy" />
                  <strong>{i.name}</strong>
                  <span>
                    {typesFor(i).includes("single")
                      ? money(i.price)
                      : "セット " + money(i.price + setSurcharge)}
                  </span>
                  {!typesFor(i).includes("single") && !drinks.length && (
                    <small>セットドリンク販売時間外</small>
                  )}
                </button>
              ))}
          </div>
        </section>
      ))}
      <p>
        合計金額　<strong>{money(total)}</strong>
      </p>
      <button
        type="button"
        className="c-button"
        aria-haspopup="dialog"
        onClick={() => sheet.current?.showModal()}
      >
        カートを見る
      </button>
      <dialog ref={sheet} className="p-cart-sheet" aria-labelledby={titleId}>
        <header>
          <h2 id={titleId}>カート内の商品</h2>
          <button className="c-button" onClick={() => sheet.current?.close()}>
            閉じる
          </button>
        </header>
        {!cartLines.length && <p>カートは空です。</p>}
        <CartContents
          lines={cartLines}
          edit={(group) => setEditRoute(group[0].id)}
        />
      </dialog>
    </>
  );
}
