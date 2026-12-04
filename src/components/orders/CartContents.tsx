import { money, type Line } from "../../features/orders/model";

export function cartGroups(lines: Line[]) {
  const groups = new Map<string, Line[]>();
  for (const line of lines) {
    const key = JSON.stringify([
      line.productId ?? line.id,
      Boolean(line.drinkId),
    ]);
    const group = groups.get(key);
    if (group) group.push(line);
    else groups.set(key, [line]);
  }
  return [...groups.values()];
}
export function CartContents({
  lines,
  edit,
}: {
  lines: Line[];
  edit?: (group: Line[]) => void;
}) {
  return (
    <>
      {cartGroups(lines).map((group) => {
        const first = group[0],
          name = first.drinkId
            ? (first.productName ??
                first.name.replace(/ セット[（(].*[）)]$/, "")) + " セット"
            : first.name;
        const summary = (
          <>
            <span className="p-order__row">
              <strong>
                {name} × {group.reduce((n, i) => n + i.quantity, 0)}
              </strong>
              <strong>
                {money(group.reduce((n, i) => n + i.price * i.quantity, 0))}
              </strong>
            </span>
            {first.drinkId &&
              group.map((i) => (
                <span className="p-cart__drink" key={i.id}>
                  {i.drinkName ??
                    i.name.match(/ セット[（(](.*)[）)]$/)?.[1] ??
                    i.drinkId}{" "}
                  × {i.quantity}
                </span>
              ))}
          </>
        );
        return edit ? (
          <button
            type="button"
            className="p-cart__edit"
            key={first.id}
            onClick={() => edit(group)}
          >
            {summary}
          </button>
        ) : (
          <div key={first.id}>{summary}</div>
        );
      })}
      <p className="p-order__row">
        <strong>合計金額</strong>
        <strong>
          {money(lines.reduce((n, i) => n + i.price * i.quantity, 0))}
        </strong>
      </p>
    </>
  );
}
export function CookingIndicator() {
  return <img src="src/assets/mobileOrder/Cooking.svg" alt="" />;
}
