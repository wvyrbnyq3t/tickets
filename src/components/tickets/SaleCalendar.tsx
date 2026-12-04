import { MonthCalendar } from "../MonthCalendar";
type Day = { date: string; status:string;limit:number;reason: string; remaining: number };
const labels={available:"残りあり",low:"残りわずか",full:"残りなし",upcoming:"販売前",none:"販売なし"} as const;
type State=keyof typeof labels;
function stateFor(day:Day|undefined,today:string):State{
 if(!day||day.date<today)return "none";
 if(day.status==="preOpen")return "upcoming";
 if(day.status!=="open")return "none";
 if(day.reason)return "full";
 return day.remaining<=day.limit*0.1?"low":"available";
}
export function SaleCalendar({
  days,
  today,
  value,
  onChange,
}: {
  days: Day[];
  today: string;
  value: string;
  onChange: (date: string) => void;
}) {
  const months=[today,...days.map(d=>d.date)].sort();
  const initialMonth=value || [...days].sort((a,b)=>a.date.localeCompare(b.date)).find(d=>!d.reason)?.date || today;
  const current=days.find(d=>d.date===value);
  return <MonthCalendar initialMonth={initialMonth} minMonth={months[0].slice(0,7)} maxMonth={months.at(-1)!.slice(0,7)}
    value={value} onChange={onChange} legend={labels} cell={date=>{
      const d=days.find(s=>s.date===date), mark=stateFor(d,today);
      return {mark,label:labels[mark]+" "+(d?(d.reason || "残り"+d.remaining+"枚"):"販売対象外"),disabled:!d || !!d.reason};
    }}>
      {days.some(d=>d.status==="open"&&d.remaining>0&&d.date>=today&&d.reason)&&<p className="u-small">残数が取得人数に満たない日は選択できません。</p>}
      <p aria-live="polite">
        {current
          ? "選択日　" +
            value +
            "　" +
            (current.reason || "残り" + current.remaining + "枚")
          : "来場日を選択してください。"}
      </p>
    </MonthCalendar>;
}
