import type { ReactNode } from "react";

export function FacilityGroups<T>({
  facilities,
  lottery = false,
  reason,
  children,
}: {
  facilities: T[];
  lottery?: boolean;
  reason: (facility: T) => string;
  children: (facility: T, reason: string) => ReactNode;
}) {
  const rows = facilities.map((facility) => ({
    facility,
    message: reason(facility),
  }));
  return (
    <div className="p-facility-groups">
      {[true, false].map((available) => {
        const group = rows.filter((row) => !row.message === available);
        const label =
          (lottery ? "抽選" : "利用") +
          (available ? "可能な施設" : "不可能な施設");
        return (
          <section key={label} aria-label={label}>
            <h2>{label}</h2>
            {group.length ? (
              group.map((row) => children(row.facility, row.message))
            ) : (
              <p>該当する施設はありません。</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
