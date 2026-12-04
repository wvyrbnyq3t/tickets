import { MonthCalendar } from "../MonthCalendar";

export function SalesCalendar({dates,today,value,onChange}: {
  dates:string[]; today:string; value:string; onChange:(date:string)=>void;
}) {
  const sorted=[today,...dates].sort();
  return <MonthCalendar initialMonth={value || today} minMonth={sorted[0].slice(0,7)}
    maxMonth={sorted.at(-1)!.slice(0,7)} value={value} onChange={onChange}
    legend={{available:"販売日",none:"未登録"}}
    cell={d=>dates.includes(d)?{mark:"available",label:"登録済みの販売日",disabled:false}
      :{mark:"none",label:"未登録",disabled:false}}/>;
}
