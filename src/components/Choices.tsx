import { useId } from "react";

export function Choices({
  name,
  items,
  value,
  onChange,
}: {
  name?: string;
  items: { id: string; name: string; desc: string; disabled?: boolean }[];
  value: string | readonly string[];
  onChange: (id: string) => void;
}) {
  const group = useId();
  return (
    <div className="p-order__choices">
      {items.map((i) => (
        <label key={i.id} className="p-order__option">
          <input
            type={typeof value === "string" ? "radio" : "checkbox"}
            name={name ?? group}
            checked={typeof value === "string" ? i.id === value : value.includes(i.id)}
            disabled={i.disabled}
            onChange={() => onChange(i.id)}
          />
          <span>
            <strong>{i.name}</strong>
            <small>{i.desc}</small>
          </span>
        </label>
      ))}
    </div>
  );
}
