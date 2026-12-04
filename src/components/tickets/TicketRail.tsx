import { Children, useRef, useState, type PointerEvent, type ReactNode } from "react";

function slideStep(rail: HTMLDivElement) {
  const [first, second] = Array.from(rail.children);
  return second ? second.getBoundingClientRect().left - first.getBoundingClientRect().left : rail.clientWidth;
}

export function TicketRail({ children }: { children: ReactNode }) {
  const items = Children.toArray(children);
  const [index, setIndex] = useState(0);
  const drag = useRef<{ id: number; x: number; left: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const multiple = items.length > 1;

  function finish(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || event.pointerId !== start.id) return;
    drag.current = null;
    const rail = event.currentTarget;
    if (!start.moved) return;
    const width = slideStep(rail);
    const distance = rail.scrollLeft - start.left;
    let page = Math.round(rail.scrollLeft / width);
    const origin = Math.round(start.left / width);
    if (page === origin && Math.abs(distance) >= Math.min(64, width / 4))
      page += Math.sign(distance);
    delete rail.dataset.dragging;
    if (rail.hasPointerCapture(start.id)) rail.releasePointerCapture(start.id);
    rail.scrollTo({ left: page * width, behavior: "instant" });
  }

  if (!items.length) return null;
  return (
    <section aria-label="チケット一覧">
      {multiple && <p className="c-ticket-rail__position">
        {Math.min(index + 1, items.length)} / {items.length}
      </p>}
      <div className="c-ticket-rail" data-multiple={multiple}
        tabIndex={multiple ? 0 : undefined}
        onPointerDown={event => {
          if (!multiple || event.pointerType !== "mouse" || event.button !== 0 ||
            (event.target as Element).closest("dialog,button:not(.p-admission-card),a,input,select,textarea,summary")) return;
          suppressClick.current = false;
          drag.current = { id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
        }}
        onPointerMove={event => {
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          if (!(event.buttons & 1)) { finish(event); return; }
          const dx = event.clientX - start.x;
          if (!start.moved && Math.abs(dx) < 5) return;
          const rail = event.currentTarget;
          if (!start.moved) {
            start.moved = true;
            suppressClick.current = true;
            rail.dataset.dragging = "true";
            rail.setPointerCapture(start.id);
          }
          rail.scrollLeft = start.left - dx;
        }}
        onClickCapture={event => {
          if (event.detail && suppressClick.current) { event.stopPropagation(); suppressClick.current = false; }
        }}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
        onKeyDown={event => {
          if (event.target !== event.currentTarget || !["ArrowLeft","ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          const rail = event.currentTarget;
          const width = slideStep(rail);
          const next = Math.round(rail.scrollLeft / width) + (event.key === "ArrowRight" ? 1 : -1);
          rail.scrollTo({left: next * width, behavior: "instant"});
        }}
        onScroll={event => {
          const rail = event.currentTarget;
          if (rail.clientWidth) setIndex(Math.max(0, Math.round(rail.scrollLeft / slideStep(rail))));
        }}>
        {items.map(item => <div className="c-ticket-rail__slide" key={(item as {key?: string}).key}>{item}</div>)}
      </div>
    </section>
  );
}
