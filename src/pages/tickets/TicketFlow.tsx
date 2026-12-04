import {PullToRefresh} from "../../components/PullToRefresh";
import { HourlySlotChoices } from "../../components/orders/components";
import { AccountChoices, type AccountChoice } from "../../components/AccountChoices";
import { TicketRail } from "../../components/tickets/TicketRail";
import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { FacilityGroups } from "../../components/FacilityGroups";

export interface FlowSlot {
  id: string;
  time: string;
  title?: string;
  detail?: string;
  available: boolean;
  remaining?: number;
}
export interface FlowFacility {
  id: string;
  name: string;
  place: string;
  reason: string;
  slots: FlowSlot[];
}
export interface FlowReceipt {
  message: string;
  code?: string;
}


export function TicketFlow({
  lottery, timed=false, submitPasses, submitLottery,
  day,
  tickets,
  facilitiesFor,
}: {
  lottery: boolean; timed?:boolean;
  submitLottery:(ids:string[],fid:string,slot:FlowSlot)=>Promise<FlowReceipt[]>;
  submitPasses:(ids:string[],fid:string,slot:FlowSlot)=>Promise<string[]>;
  tickets: AccountChoice[];
  day: string;
  facilitiesFor: (ticketId: string) => FlowFacility[];
}) {
  const [step, setStep] = useState<
    "ticket" | "facility" | "slot" | "confirm" | "result"
  >("ticket");
  const [ids, setIds] = useState<string[]>([]),
    [fid, setFid] = useState("");
  const [selection, setSelection] = useState<FlowSlot>();
  const [results, setResults] = useState<
      (FlowReceipt & { ticketId: string; label: string })[]
    >([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const eligible = tickets.filter(t => !t.restriction);
  const selected = eligible.filter(t => ids.includes(t.id));
  const [offered,setOffered]=useState<FlowFacility[]>([]);
  const [shownFacility,setShownFacility]=useState<FlowFacility>();
  const [plan, setPlan] = useState<FlowSlot[]>([]);
  const lists = selected.map((t) => facilitiesFor(t.id));
  const facilities = (lists[0] ?? []).map((f) => {
    const blocked = selected.flatMap((t, i) => {
      const reason = lists[i].find((x) => x.id === f.id)?.reason;
      return reason ? [t.label + "：" + reason] : [];
    });
    if (
      !lottery &&
      !f.slots.some(s=>(s.remaining??0)>=selected.length) &&
      !blocked.length
    )
      blocked.push("選択した枚数分の空き枠がありません。");
    return { ...f, slots: timed ? f.slots.map(s=>({...s,available:s.available && (s.remaining??0)>=selected.length})) : f.slots, reason: blocked.join("　") };
  });
  const facility = facilities.find((f) => f.id === fid);
  function allocate(f: FlowFacility) {
    const first=f.slots.find(s=>(s.remaining??0)>=selected.length);
    return first ? Array<FlowSlot>(selected.length).fill(first) : [];
  }
  const pickSlot=lottery || timed;
  const currentPlan = facility && !lottery ? allocate(facility) : [];
  const isValid = () =>
    selected.length > 0 && selected.length === ids.length &&
    facility &&
    !facility.reason &&
    (pickSlot
      ? facility.slots.some(
          (s) =>
            s.id === selection?.id && s.time === selection?.time && s.available,
        )
      : plan.length === selected.length &&
        plan.every(
          (s, i) =>
            s.id === currentPlan[i]?.id && s.time === currentPlan[i]?.time,
        ));
  const sequence = pickSlot
    ? ["ticket", "facility", "slot", "confirm", "result"]
    : ["ticket", "facility", "confirm", "result"];
  const labels = {
    ticket: "参加するメンバーを選択",
    facility: "利用する施設を選択",
    slot: "利用枠を選択",
    confirm: "内容確認",
    result: lottery ? "抽選結果" : "取得完了",
  };
  function move(to: typeof step) {
    setStep(to);
    setError("");
  }
  function choose(f: FlowFacility) {
    const latest=facilities.find(item=>item.id===f.id);
    if(!latest || latest.reason || (!pickSlot && allocate(latest)[0]?.id!==allocate(f)[0]?.id)){
      setOffered(facilities);setError("受付状況が変わりました。施設を選び直してください。");return;
    }
    setShownFacility(latest);
    setFid(f.id);
    setSelection(undefined);
    setPlan(lottery ? [] : allocate(f));
    move(pickSlot ? "slot" : "confirm");
  }
  async function confirm() {
    if (lock.current) return;
    if(!lottery && !isValid()){setIds([]);move("ticket");setError("利用枠が変更されました。チケット選択からやり直してください。");return}
    if (lottery && !isValid()) return;
    lock.current = true;
    setBusy(true);
    try {
      if(lottery){
        const receipts=await submitLottery(selected.map(t=>t.id),fid,selection!);
        setResults(receipts.map((r,i)=>({...r,ticketId:selected[i].id,label:selected[i].label})));
        move("result");
        return;
      }
      const codes=await submitPasses(selected.map(t=>t.id),fid,timed?selection!:plan[0]);
      setResults(selected.map((t,i)=>({ticketId:t.id,label:t.label,code:codes[i],message:"チケットを取得しました。"})));
      move("result");
    } catch (e) {
      if(!lottery){setIds([]);move("ticket");}
      setError(e instanceof Error ? e.message : "確定できませんでした。");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="p-ticket-flow"
      aria-label={lottery ? "抽選応募" : "先着順発券"}
    >
      {(step==="facility" || step==="slot") && <PullToRefresh onRefresh={()=>{setOffered(facilities);setShownFacility(facility)}}/>}
      <p className="u-small">
        ステップ {sequence.indexOf(step) + 1} / {sequence.length}
      </p>
      <h2>{labels[step]}</h2>
      {lottery && selected.length>1 && step==="confirm" && <p>{selected.length}枚をまとめて抽選します。全員が当選、または全員が落選します。</p>}
      {step === "ticket" &&
        (tickets.length ? (
          <>
            {eligible.length > 0 && (
              <div className="l-row" role="group" aria-label="メンバーの一括選択">
                <button type="button" className="c-button"
                  disabled={selected.length === eligible.length}
                  onClick={() => setIds(eligible.map(t => t.id))}>すべて選択</button>
                <button type="button" className="c-button"
                  disabled={!selected.length}
                  onClick={() => setIds([])}>選択解除</button>
              </div>
            )}
            <AccountChoices members={tickets} value={selected.map(t => t.id)}
              onChange={id => setIds(current => current.includes(id)
                ? current.filter(previous => previous !== id) : [...current, id])} />
            <p role="status">選択中　{selected.length}人</p>
            <button
              className="c-button c-button--primary"
              disabled={!selected.length}
              onClick={() => {
                setFid("");
                setOffered(facilities);move("facility");
              }}
            >
              次へ
            </button>
          </>
        ) : (
          <p>選択できるアカウントがありません。</p>
        ))}
      {step === "facility" && (
        <FacilityGroups
          lottery={lottery}
          facilities={lottery?facilities:offered}
          reason={(f) => f.reason}
        >
          {(f, reason) => (
            <button
              className="p-ticket-flow__choice"
              key={f.id}
              disabled={!!reason}
              onClick={() => choose(f)}
            >
              <strong>{f.name}</strong>
              <span>
                {f.place}　{reason || (!pickSlot ? allocate(f)[0]?.time : "")}
              </span>
            </button>
          )}
        </FacilityGroups>
      )}
      {step === "slot" && (
        <>
          <p>{facility?.name}</p>
          {lottery && facility?.reason && <p>{facility.reason}</p>}
          {timed ? <HourlySlotChoices
            value={selection?.id ?? ""}
            items={(shownFacility?.slots ?? []).map(slot => ({
              id: slot.id,
              start: slot.time.slice(0, 5),
              name: slot.time,
              desc: slot.available ? "受付中" : "選択枚数分の空きなし",
              disabled: !slot.available,
            }))}
            onChange={id => {
              const slot = shownFacility?.slots.find(s => s.id === id && s.available);
              if (slot) {setSelection(slot);setError("");}
            }}
          /> : facility?.slots.map((s) => (
            <button
              key={s.id}
              className="p-ticket-flow__choice"
              disabled={!!facility.reason || !s.available}
              onClick={() => {
                setSelection(s);
                move("confirm");
              }}
            >
              <strong>
                {s.title}　{s.time}
              </strong>
              <span>
                {s.detail}　{s.available ? "" : "受付対象外"}
              </span>
            </button>
          ))}
        </>
      )}
      {step === "confirm" && (
        <>
          <dl className="p-ticket-flow__summary">
            <dt>参加するメンバー</dt>
            <dd>
              {selected.map((t) => (
                <div key={t.id}>
                  {t.label}
                </div>
              ))}
            </dd>
            <dt>利用する施設</dt>
            <dd>{facility?.name ?? "施設情報が変更されました"}</dd>
            <dt>利用枠の時間</dt>
            <dd>
              {pickSlot
                ? [selection?.title,selection?.time].filter(Boolean).join("　")
                : plan.map((s, i) => (
                    <div key={selected[i]?.id ?? i}>
                      {selected[i]?.label}　{s.time}
                    </div>
                  ))}
            </dd>
          </dl>
          {lottery && !isValid() && (
            <p role="alert">
              {facility?.reason ||
                "利用枠が変更されました。戻って選び直してください。"}
            </p>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {step === "result" && results.length > 0 && (
        <div role="status">
          <TicketRail>
            {results.map((receipt) => (
              <article key={receipt.ticketId}>
                <h3>{receipt.label}</h3>
                <p>
                  <strong>{receipt.message}</strong>
                </p>
                {receipt.code && (
                  <>
                    <QRCodeSVG
                      value={receipt.code}
                      size={124}
                      marginSize={4}
                      title="施設利用チケットのQRコード"
                    />
                    <p>{receipt.code}</p>
                  </>
                )}
              </article>
            ))}
          </TicketRail>
          <button
            className="c-button"
            onClick={() => {
              setIds([]);
              setResults([]);
              move("ticket");
            }}
          >
            チケット選択へ戻る
          </button>
        </div>
      )}
      {step !== "ticket" && step !== "result" && (
        <div className="l-form-actions">
          <button
            className="c-button"
            disabled={busy}
            onClick={() =>
              move(
                step === "facility"
                  ? "ticket"
                  : step === "slot"
                    ? "facility"
                    : pickSlot
                      ? "slot"
                      : "facility",
              )
            }
          >
            戻る
          </button>
          {timed && step === "slot" && (
            <button type="button" className="c-button c-button--primary"
              disabled={!selection || busy} onClick={() => {
                if(!isValid()){setShownFacility(facility);setSelection(undefined);setError("選択した利用枠の受付が終了したか、人数分の空きがありません。選び直してください。");return;}
                move("confirm");
              }}>
              内容確認へ
            </button>
          )}
          {step === "confirm" && (
            <button
              className="c-button c-button--primary"
              disabled={(lottery && !isValid()) || busy}
              onClick={confirm}
            >
              {busy
                ? "処理中…"
                : lottery
                  ? "抽選に応募する"
                  : "チケットを取得する"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
