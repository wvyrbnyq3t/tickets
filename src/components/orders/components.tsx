import { Choices } from "../Choices";
import { availableHours, type SlotChoice } from "../../features/orders/hourGroups";
export function HourlySlotChoices({
  items,
  openFirst = false,
  value,
  onChange,
}: {
  items: SlotChoice[];
  openFirst?: boolean;
  value: string;
  onChange: (id: string) => void;
}) {
  const groups = availableHours(items);
  if (!groups.length)
    return <p role="status">現在選択できる利用枠はありません。</p>;
  return (
    <div className="p-order-hours">
      {groups.map(([hour, options], index) => (
        <details
          key={hour}
          open={
            (openFirst && index === 0) ||
            options.some((slot) => slot.id === value && !slot.disabled) ||
            undefined
          }
        >
          <summary>{hour}</summary>
          <Choices items={options} value={value} onChange={onChange} />
        </details>
      ))}
    </div>
  );
}
