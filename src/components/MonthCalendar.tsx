import { useState } from "react";
import type { ReactNode } from "react";

export type CalendarMark = "available" | "low" | "full" | "upcoming" | "none";
function SymbolMark({state}:{state:CalendarMark}){
 return <svg className="c-calendar__mark" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
 {state==="available"?<circle cx="12" cy="12" r="9"/>:state==="low"?<path d="M12 3 22 21H2Z"/>:state==="full"?<path d="m4 4 16 16m0-16L4 20"/>:state==="upcoming"?<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/></>:<path d="M5 12h14"/>}</svg>
}
export function MonthCalendar({initialMonth, minMonth, maxMonth, value, onChange, cell, legend, children}: {
  initialMonth:string; minMonth:string; maxMonth?:string; value:string;
  onChange:(date:string)=>void;
  cell:(date:string)=>{mark:CalendarMark; label:string; disabled:boolean};
  legend:Partial<Record<CalendarMark,string>>; children?:ReactNode;
}) {
  const [month,setMonth]=useState(initialMonth.slice(0,7));
  const [y, m] = month.split("-").map(Number),
    first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(),
    length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  function shift(n: number) {
    setMonth(new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7));
  }
  return (
    <section aria-label="来場日カレンダー">
      <div className="c-calendar__header">
        <button
          type="button"
          className="c-calendar__nav" aria-label="前月"
          disabled={month <= minMonth}
          onClick={() => shift(-1)}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <strong aria-live="polite">
          {y}年{m}月
        </strong>
        <button
          type="button"
          className="c-calendar__nav" aria-label="翌月"
          disabled={!!maxMonth && month >= maxMonth}
          onClick={() => shift(1)}
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <div className="c-calendar">
        {[..."日月火水木金土"].map((w) => (
          <span className="c-calendar__weekday" key={w}>{w}</span>
        ))}
        {Array.from({ length: first }, (_, i) => (
          <span key={"blank" + i} />
        ))}
        {Array.from({ length }, (_, i) => {
          const date = month + "-" + String(i+1).padStart(2,"0");
          const {mark,label,disabled} = cell(date);
          return (
            <button
              type="button"
              key={date}
              className="c-calendar__day"
              aria-label={date + " " + label}
              disabled={disabled}
              aria-pressed={!disabled && value === date}
              onClick={() => onChange(date)}
            >
              <span>{i+1}</span><SymbolMark state={mark}/>
            </button>
          );
        })}
      </div>
      <ul className="c-calendar__legend" aria-label="カレンダーの凡例">
        {Object.entries(legend).map(([mark,label])=><li key={mark}><SymbolMark state={mark as CalendarMark}/>{label}</li>)}
      </ul>
      {children}
    </section>
  );
}
