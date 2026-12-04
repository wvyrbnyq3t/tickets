import { useEffect } from "react";

export function MobileNavigation({
  items,
  active,
  onSelect,
}: {
  items: string[][];
  active: string;
  onSelect: (key: string) => void;
}) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [active]);
  return (
    <nav className="c-mobile-nav" aria-label="メインメニュー">
      {items.map(([key, label, short]) => (
        <button
          type="button"
          key={key}
          aria-label={label}
          aria-current={active === key ? "page" : undefined}
          onClick={() => onSelect(key)}
        >
          {short || label}
        </button>
      ))}
    </nav>
  );
}
