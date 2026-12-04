import {GuestNotifications} from "../components/GuestNotifications";
import { AccountGroups } from "./AccountGroups";
import type { Membership } from "../features/groups/accounts";
import { arrivalRestriction } from "../../backend/functions/arrival-window.ts";
import { Button } from "../components/Button";
import { HeaderMenu } from "../components/HeaderMenu";
import {
  CartContents,
  CookingIndicator,
} from "../components/orders/CartContents";
import { VisitorCounter } from "./VisitorCounter";
import { beginAction } from "../features/actionFeedback";
import { FacilityPicker } from "../components/FacilityPicker";
import { GuestPlans, type Plan } from "./GuestPlans";
import { RefreshData } from "../context/RefreshData";
import { PullToRefresh } from "../components/PullToRefresh";
import {
  kindLabels,
  kindOf,
  timedDefaults,
} from "../../backend/functions/facility-types.ts";
import { TimedSettings } from "./admin/TimedSettings";
import { SalesCalendar } from "../components/admin/SalesCalendar";
import { CapacityInput } from "../components/CapacityInput";
import { saleStatus } from "../../backend/functions/sale-schedule.ts";
import { MenuManager } from "./orders/MenuManager";
import { onSale } from "../../backend/functions/menu-options.ts";
import { ProductMenu } from "./orders/ProductMenu";
import { menuOptions, type Menu } from "../features/orders/model";
import { optionKey } from "../../backend/functions/menu-options.ts";
import { TicketRail } from "../components/tickets/TicketRail";
import { useLocation, useNavigate } from "react-router-dom";
import { MobileNavigation } from "../components/MobileNavigation";
import { TicketFlow } from "./tickets/TicketFlow";
import { FacilityGroups } from "../components/FacilityGroups";
import { HourlySlotChoices } from "../components/orders/components";
import {
  useEffect,
  useMemo, useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { DocumentData } from "firebase/firestore";
import type { User } from "firebase/auth";
import {
  createFirebaseAdapter,
  type EntryAction,
} from "../features/firebase/adapter";

type Adapter = ReturnType<typeof createFirebaseAdapter>;
type Row = DocumentData;
type Rows = Record<string, Row[]>;
type Run = (
  action: EntryAction,
  payload?: Record<string, unknown>,
  requestId?: string,
) => Promise<Record<string, unknown>>;
const roleNames = {
  admin: "管理者",
  cast: "キャスト",
  guest: "ゲスト",
};
const states = {
  reserved: "来店待ち",
  arrived: "準備待ち",
  ready: "準備完了",
  completed: "受け取り完了",
  canceled: "キャンセル済み",
  issued: "未使用",
  used: "使用済み",
  won: "当選",
  lost: "落選",
  expired: "期限切れ",
  open: "販売中",
  closed: "販売終了",
  preOpen: "販売前",
  paused: "一時停止",
};
import { firebaseConfig as config } from "../libs/firebase/config";
const yen = (n: number) => n.toLocaleString("ja-JP") + "円";
const textError = (e: unknown) => (e instanceof Error ? e.message : String(e));

function CartRows({ items }: { items: Row[] }) {
  return (
    <CartContents
      lines={items.map((i) => ({
        id: optionKey(i.menuId, i.drinkId),
        productId: i.menuId,
        drinkId: i.drinkId,
        name: i.name,
        productName: i.productName,
        drinkName: i.drinkName,
        quantity: i.quantity,
        price: i.unitPrice,
        description: "",
      }))}
    />
  );
}
const publicGroups = [
  "facilities",
  "menus",
  "lotterySlots",
  "firstComeSlots",
  "mobileOrderTimeSlots",
] as const;
const privateGroups = [
  "mobileOrders",
  "lotteryApplications",
  "lotteryTickets",
  "firstComeTickets",
] as const;
export default function LiveOperations() {
  const adapter = useMemo(
    () =>
      Object.values(config).every(Boolean)
        ? createFirebaseAdapter(config)
        : null,
    [],
  );
  const [user, setUser] = useState<User | null | undefined>(),
    [error, setError] = useState("");
  useEffect(() => adapter?.onUser(setUser), [adapter]);
  if (!adapter)
    return (
      <main className="l-main">
        <h1>Firebase接続設定が必要です</h1>
        <p>Webアプリの設定値を確認してください。</p>
      </main>
    );
  if (!user)
    return (
      <main className="l-main">
        <h1>ENTRY / operations</h1>
        {user === undefined ? (
          <p>ログイン状態を確認中…</p>
        ) : (
          <Button
            onClick={() =>
              adapter.signIn().catch((e) => setError(textError(e)))
            }
          >
            Googleでログイン
          </Button>
        )}
        {error && <p role="alert">{error}</p>}
      </main>
    );
  return <LiveSession key={user.uid} adapter={adapter} user={user} />;
}
function LiveSession({ adapter, user }: { adapter: Adapter; user: User }) {
  const [profile, setProfile] = useState<Row>(),
    [rows, setRows] = useState<Rows>({}),
    [scope, setScope] = useState(""),
    [assign, setAssign] = useState<Record<string, boolean>>({}),
    [message, setMessage] = useState(""),
    [working, setWorking] = useState(false);
  const update = (key: string, list: Row[]) =>
    setRows((prev) => ({ ...prev, [key]: list }));
  const error = (e: unknown) => setMessage(textError(e));
  const run: Run = async (action, payload = {}, requestId) => {
    const feedback = beginAction();
    setWorking(true);
    setMessage("");
    try {
      const result = await adapter.execute(action, payload, requestId);
      setMessage(
        action === "lottery"
          ? result.won
            ? "当選しました。"
            : "落選しました。この施設への再応募はできません。"
          : action === "scan"
            ? "認証結果　" + (states[String(result.status)] ?? "有効")
            : "反映しました。",
      );
      feedback.success();
      return result;
    } catch (e) {
      feedback.failure(e);
      error(e);
      throw e;
    } finally {
      setWorking(false);
    }
  };
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    adapter
      .ensureProfile(user)
      .then(() => {
        if (active)
          unsubscribe = adapter.subscribeProfile(user.uid, setProfile, error);
      })
      .catch((e) => {
        if (active) error(e);
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [adapter, user]);
  useEffect(() => {
    if(!profile || profile.role==="guest")return;
    const stops = publicGroups.map((g) =>
      adapter.subscribe(g, [], (list) => update(g, list), error),
    );
    return () => stops.forEach((s) => s());
  }, [adapter,profile?.role]);
  const all = rows.facilities ?? [],
    facilityKeys = all.map((f) => f.id).join("|");
  useEffect(() => {
    if(profile?.role!=="cast")return;
    setAssign({});
    const stops = all.map((f) =>
      adapter.subscribeAssignment(
        f.id,
        user.uid,
        (ok) => setAssign((a) => ({ ...a, [f.id]: ok })),
        error,
      ),
    );
    return () => stops.forEach((s) => s());
  }, [facilityKeys, user.uid, adapter,profile?.role]);
  const admin = profile?.role === "admin",
    guest = profile?.role === "guest",
    operator = profile?.role === "cast";
  const facilities = operator ? all.filter((f) => assign[f.id]) : all;
  const [staffPage, setStaffPage] = useState("scan");
  const [adminPage, setAdminPage] = useState("administration");
  const staff = profile?.role === "cast" && profile.facilityManager !== true;
  useEffect(() => {
    if (staff)
      return adapter.subscribe(
        "visitorGroups",
        [{ field: "userId", value: user.uid }],
        (list) => update("visitorGroups", list),
        error,
      );
  }, [staff, adapter, user.uid]);
  const staffView =
    staffPage === "counter"
      ? "counter"
      : staffPage === "queue" && facilities.some((f) => f.mobileOrder)
        ? "queue"
        : "scan";
  const liveFacilities =
    staff && staffView === "queue"
      ? facilities.filter((f) => f.mobileOrder)
      : facilities;
  const managerRoute = useLocation().pathname;
  const navFacility = useNavigate();
  const manager = profile?.role === "cast" && profile.facilityManager === true;
  const managerId = managerRoute.startsWith("/facility/")
    ? managerRoute.split("/")[2]
    : "";
  const workFacility = manager
    ? liveFacilities.find((f) => f.id === managerId)
    : (liveFacilities.find((f) => f.id === scope) ?? liveFacilities[0]);
  const selected = workFacility;
  useEffect(() => {
    if (!profile || guest) return;
    const scopeFilter = guest
      ? [{ field: "userId" as const, value: user.uid }]
      : [{ field: "facilityId" as const, value: selected?.id ?? "" }];
    const stops = privateGroups.map((group) => {
      update(group, []);
      if (!guest && !selected) return () => {};
      return adapter.subscribe(
        group,
        scopeFilter,
        (list) => update(group, list),
        error,
      );
    });
    if (admin)
      stops.push(
        adapter.subscribe("users", [], (list) => update("users", list), error),
      );
    return () => stops.forEach((s) => s());
  }, [profile?.role, selected?.id, user.uid, adapter]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const iso = new Date(now + 9 * 3600000).toISOString(),
    today = iso.slice(0, 10),
    clock = iso.slice(11, 16);
  return (
    <div
      className={
        "l-app l-app--live " +
        (staff || guest ? "l-app--handheld" : "l-app--operations")
      }
    >
      <HeaderMenu key={profile?.role}>
        <header className="l-header">
          <strong>ENTRY / operations</strong>
          <span>
            {profile && roleNames[profile.role]}　{user.displayName}
          </span>
          <Button onClick={() => adapter.signOut().catch(error)}>
            ログアウト
          </Button>
        </header>
      </HeaderMenu>
      <div className="l-workspace">
        {admin && (
          <aside className="l-sidebar">
            <div className="l-sidebar__heading">管理者メニュー</div>
            <nav aria-label="管理者メニュー">
              {[
                ["administration", "運営管理"],
                ["facilities", "運営施設管理"],
                ["scan", "チケットスキャン"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  className={
                    "c-nav__item " + (adminPage === key ? "is-active" : "")
                  }
                  aria-current={adminPage === key ? "page" : undefined}
                  onClick={() => setAdminPage(key)}
                >
                  {label}
                </button>
              ))}
            </nav>
          </aside>
        )}
        <main className="l-main">
          <p>
            {today}　{clock} JST
          </p>
          {message && (
            <p className="c-notice" role="status">
              {message}
            </p>
          )}
          <fieldset
            disabled={working}
            style={{ border: 0, padding: 0, minWidth: 0 }}
          >
            {!profile ? (
              <p>利用権限を確認中…</p>
            ) : guest ? (
              <Guest {...{today,clock,run,adapter}} userName={profile.displayName||"ゲスト"} userId={user.uid}/>
            ) : (
              <>
                {admin && adminPage === "administration" && (
                  <Administration {...{ rows, run }} />
                )}
                {admin && adminPage === "facilities" && (
                  <>
                    <h1>運営施設管理</h1>
                    <button
                      className="c-button"
                      onClick={() => setAdminPage("createFacility")}
                    >
                      施設を追加
                    </button>
                    {liveFacilities.map((f) => (
                      <button
                        key={f.id}
                        className="c-facility-row"
                        onClick={() => {
                          setScope(f.id);
                          setAdminPage("facility");
                        }}
                      >
                        <span>
                          <strong>{f.name}</strong>
                          <small>{f.place}</small>
                        </span>
                      </button>
                    ))}
                  </>
                )}
                {admin &&
                  ["facility", "createFacility"].includes(adminPage) && (
                    <button
                      className="c-button"
                      onClick={() => setAdminPage("facilities")}
                    >
                      施設一覧に戻る
                    </button>
                  )}
                {admin && adminPage === "createFacility" && (
                  <Editor
                    title="施設を新規登録"
                    fields={infoFields()}
                    onSave={async (p) => {
                      const r = await run("createFacility", p);
                      setAdminPage("facilities");
                      return r;
                    }}
                  />
                )}
                {manager && !selected && (
                  <FacilityPicker
                    facilities={liveFacilities.map((f) => ({
                      id: f.id,
                      name: f.name,
                      place: f.place,
                    }))}
                    open={(id) => navFacility("/facility/" + id)}
                  />
                )}
                {manager && selected && (
                  <Button onClick={() => navFacility("/")}>
                    担当施設を選び直す
                  </Button>
                )}
                {staff && (!staff || staffView === "queue") && (
                  <label className="c-field p-facility-picker">
                    担当施設
                    <select
                      value={selected?.id ?? ""}
                      onChange={(e) => setScope(e.target.value)}
                    >
                      {liveFacilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {staff && staffView === "counter" && (
                  <VisitorCounter
                    key={user.uid + today}
                    date={today}
                    userId={user.uid}
                    clock={clock}
                    groups={(rows.visitorGroups ?? []).map((g) => ({
                      date: g.date,
                      count: g.count,
                      userId: g.userId,
                    }))}
                    record={(count, id) =>
                      run("recordVisitorGroup", { date: today, count }, id)
                    }
                  />
                )}
                {((staff && staffView === "scan") ||
                  (admin && adminPage === "scan")) && <Scanner run={run} />}
                {selected &&
                  (!admin || adminPage === "facility") &&
                  (!staff || staffView === "queue") && (
                    <Management
                      key={selected.id}
                      f={selected}
                      {...{ rows, run, today }}
                      role={
                        manager
                          ? "facility_manager"
                          : staff
                            ? "staff"
                            : profile.role
                      }
                    />
                  )}
              </>
            )}
          </fieldset>
        </main>
      </div>
      {staff && (
        <MobileNavigation
          items={[
            ["scan", "チケットスキャン", "スキャン"],
            ["counter", "来場者カウント", "来場者カウント"],
            ...(facilities.some((f) => f.mobileOrder)
              ? [["queue", "商品のお渡し", "受け渡し"]]
              : []),
          ]}
          active={staffView}
          onSelect={setStaffPage}
        />
      )}
    </div>
  );
}
function Guest({adapter,today,clock,run,userName,userId}:{adapter:Adapter;today:string;clock:string;run:Run;userName:string;userId:string}){
  const [rows,setRows]=useState<Rows>({});
  const [noticePlans,setNoticePlans]=useState<Rows>({});
  const noticeRevision=useRef(0);
  async function dailyPlans(){
    const rev=++noticeRevision.current;
    const plans=await adapter.daily(userId,today);
    if(rev===noticeRevision.current)setNoticePlans(plans);
    return plans;
  }
  const [memberships,setMemberships]=useState<Membership[]>([]);
  const [loadError,setLoadError]=useState("");
  const revision=useRef(0);
  const [detailOrder, setDetailOrder] = useState("");
  const [view, setView] = useState("メインページ"),
    [step, setStep] = useState(2),
    [fid, setFid] = useState(""),
    [sid, setSid] = useState(""),
    [chosenSlot, setChosenSlot] = useState<Row>(),
    [qty, setQty] = useState<Record<string, number>>({}),
    [editing, setEditing] = useState("");
  const [chosenGroup, chooseGroup] = useState("");
  const [ticketScreen,setTicketScreen]=useState({stage:"ticket",facility:""});
  const service=({"抽選":"lottery","先着順":"firstCome","時間指定先着":"timed","モバイルオーダー":"mobileOrder"} as Record<string,string>)[view];
  const orderFlow=view==="モバイルオーダー";
  const stage=orderFlow?(step===2?"facility":step===3?"slot":step===4?"menu":"review"):ticketScreen.stage;
  const scope=stage==="slot"?(orderFlow?fid:ticketScreen.facility):stage==="menu"?fid:"";
  const [loading,setLoading]=useState(false);
  async function load(){
    const token=++revision.current;
    const write=(patch:Rows)=>{if(token===revision.current)setRows(prev=>({...prev,...patch}));};
    setLoadError("");setLoading(true);
    try{
      if(view==="メインページ"){write({lotteryTickets:[],firstComeTickets:[],mobileOrders:[],...await dailyPlans()});return;}
      if(view==="注文履歴"){write({mobileOrders:await adapter.refresh("mobileOrders",[{field:"userId",value:userId}])});return;}
      if(view==="同行グループ" || (service && !orderFlow && stage==="ticket")){
        const own=await dailyPlans();
        const patch:Rows={firstComeTickets:own.firstComeTickets??[],lotteryTickets:own.lotteryTickets??[]};
        const groups=chosenGroup?[chosenGroup]:[];
        for(const kind of ["lotteryApplications","lotteryTickets","firstComeTickets"] as const){
          const shared=await Promise.all(groups.map(value=>adapter.refresh(kind,[{field:"groupId",value},{field:"date",value:today}])));
          const mine=kind==="lotteryApplications"?await adapter.refresh(kind,[{field:"userId",value:userId},{field:"date",value:today}]):patch[kind];
          patch[kind]=Array.from(new Map([...mine,...shared.flat()].map(r=>[r.id,r])).values());
        }
        write({...patch,mobileOrders:[]});return;
      }
      if(!service || stage==="review" || stage==="confirm" || stage==="result")return;
      if(stage==="menu"){write({menus:await adapter.refresh("menus",[{field:"facilityId",value:scope}])});return;}
      if(stage==="slot" || stage==="facility"){
        const venues=stage==="facility"?await adapter.refresh("facilities",[]):[];
        const ids=stage==="slot"?[scope]:venues.filter((f:Row)=>f[service]).map(f=>f.id);
        const kind=orderFlow?"mobileOrderTimeSlots":service==="lottery"?"lotterySlots":"firstComeSlots";
        const slots=await Promise.all(ids.filter(Boolean).map(value=>adapter.refresh(kind,[{field:"facilityId",value},{field:"date",value:today}])));
        const menuFlags=orderFlow && stage==="facility"?await Promise.all(ids.map(async id=>({id,available:await adapter.hasActiveMenu(id)}))):undefined;
        write({...stage==="facility"?{facilities:venues}:{},...menuFlags?{menuFlags}:{},[kind]:slots.flat()});
      }
    }catch(e){if(token===revision.current)setLoadError(textError(e));throw e;}
    finally{if(token===revision.current)setLoading(false);}
  }
  useEffect(()=>{void load().catch(()=>{});return ()=>{revision.current++};},[userId,today,view,service,stage,scope,chosenGroup]);
  useEffect(()=>{if(view!=="同行グループ" && (!service || orderFlow))return;
    return adapter.groups.watchMine(userId,setMemberships,e=>setLoadError(textError(e)));
  },[view,service,userId,adapter]);
  useEffect(()=>{if(view!=="注文詳細" || !detailOrder)return;
    return adapter.watchOrder(detailOrder,list=>setRows(r=>({...r,mobileOrders:list})),e=>setLoadError(textError(e)));
  },[view,detailOrder,adapter]);
  const order=rows.mobileOrders?.find(o=>o.id===detailOrder);
  useEffect(()=>{if(view!=="注文詳細" || order?.status!=="arrived")return;
    return adapter.watchAhead(order.facilityId,order.queueSequence,list=>setRows(r=>({...r,queuePositions:list})),e=>setLoadError(textError(e)));
  },[adapter,view,order?.facilityId,order?.status,order?.queueSequence]);
  const groupId = memberships.some((m) => m.groupId === chosenGroup)
    ? chosenGroup
    : "";
  const [memberList, setMemberList] = useState<Membership[]>([]);
  useEffect(() => {
    if (!groupId || !service || orderFlow) return;
    return adapter.groups.watchMembers(groupId, setMemberList, () =>
      setMemberList([]),
    );
  }, [adapter, groupId,service,orderFlow]);
  const participants = groupId
    ? memberList
        .filter((m) => m.groupId === groupId)
        .map((m) => ({ id: m.userId, label: m.displayName }))
    : [{ id: userId, label: userName }];
  const facilities = rows.facilities ?? [],
    store = facilities.find((f) => f.id === fid),
    slot =
      chosenSlot?.id === sid
        ? chosenSlot
        : rows.mobileOrderTimeSlots?.find(
            (s) => s.id === sid && s.facilityId === fid,
          );
  const menu = (rows.menus ?? []).filter(
    (m) => m.facilityId === fid && onSale(m, slot?.start ?? ""),
  );
  const [productOpen, setProductOpen] = useState(false);
  const previous = editing
    ? ((rows.mobileOrders ?? []).find((o) => o.id === editing)?.items ?? [])
    : [];
  const products = menuOptions(menu as Menu[]).map((m) => {
    const old = previous.find((i) => optionKey(i.menuId, i.drinkId) === m.id);
    return old ? { ...m, price: old.unitPrice } : m;
  });
  const items = products
    .filter((m) => qty[m.id] > 0)
    .map((m) => ({
      menuId: m.productId ?? m.id,
      drinkId: m.drinkId ?? null,
      name: m.name,
      productName: m.productName,
      drinkName: m.drinkName,
      unitPrice: m.price,
      quantity: qty[m.id],
      subtotal: m.price * qty[m.id],
    }));
  const action = (name: EntryAction, p: Record<string, unknown>) =>
    run(name, p).catch(() => {});
  const fresh = () => {
    setProductOpen(false);
    setSelectionError("");
    setChosenSlot(undefined);
    setStep(2);
    setFid("");
    setSid("");
    setQty({});
    setEditing("");
  };
  const needTicket = "参加するメンバーを選択してください。";
  const draws = (f: Row) =>
    (rows.lotterySlots ?? []).filter(
      (s) => s.facilityId === f.id && s.date === today,
    );
  const openDraw = (s: Row) =>
    clock >= s.start && clock < s.end && s.issued < s.capacity;
  const drawReason = (f: Row, ticket: Row) =>
    !ticket
      ? needTicket
      : (rows.lotteryApplications ?? []).some(
            (a) =>
              a.facilityId === f.id &&
              a.userId === ticket.id &&
              a.date === today,
          )
        ? "このメンバーは応募済みです。"
        : !draws(f).some(openDraw)
          ? "受付中で空きのある抽選枠がありません。"
          : "";
  const timed = view === "時間指定先着";
  const passSlots = (f: Row) =>
    (rows.firstComeSlots ?? [])
      .filter(
        (s) =>
          s.facilityId === f.id &&
          s.date === today &&
          !!s.timed === timed &&
          s.start >= clock &&
          s.issued < s.capacity &&
          s.enabled !== false,
      )
      .sort((a, b) => a.start.localeCompare(b.start));
  function ticketRestriction(ticket: Row) {
    const blocked = (rows.firstComeTickets ?? []).filter(
      (t) =>
        t.userId === ticket.id &&
        t.date === today &&
        Boolean(t.timed) === timed &&
        !t.usedAt &&
        !t.canceledAt,
    );
    const next = Math.max(
      0,
      ...blocked.map((t) =>
        Math.max(
          t.createdAt + 7200000,
          t.status === "issued"
            ? Date.parse(today + "T" + t.end + ":00+09:00")
            : 0,
        ),
      ),
    );
    if (next <= Date.now()) return "";
    const active = blocked.some((t) => t.status === "issued" && t.end > clock);
    const display = new Date(Math.ceil(next / 60000) * 60000 + 9 * 3600000)
      .toISOString()
      .slice(11, 16);
    return (
      "次の取得は " +
      display +
      " から可能です。" +
      (active
        ? " 有効なチケットを保有中です。利用またはキャンセルするとすぐに取得できます。"
        : "")
    );
  }
  const choices = participants.map((t) => ({
    ...t,
    restriction: view === "抽選" ? "" : ticketRestriction(t),
  }));
  function passReason(f: Row, ticket: Row) {
    if (!ticket) return needTicket;
    const restriction = ticketRestriction(ticket);
    if (restriction) return restriction;
    if (
      clock < (timed ? f.timedConfig?.start : f.issueStart) ||
      !(clock < (timed ? f.timedConfig?.end : f.issueEnd))
    )
      return "発券受付時間外です。";
    return passSlots(f).length ? "" : "取得できる空き枠がありません。";
  }
  function storeReason(f: Row) {
    if (
      !(rows.menuFlags ?? []).some(
        (m) => m.id === f.id && m.available,
      )
    )
      return "注文可能な商品がありません。";
    const slots = (rows.mobileOrderTimeSlots ?? []).filter(
      (s) =>
        s.facilityId === f.id &&
        s.date === today &&
        s.withinHours !== false &&
        s.end > clock,
    );
    if (!slots.length) return "現在利用できる時間枠がありません。";
    if (!slots.some((s) => s.enabled)) return "受付を停止しています。";
    return slots.some((s) => s.enabled && s.reserved < s.capacity)
      ? ""
      : "受付枠が満枠です。";
  }
  const currentSlotOptions = () =>
    (rows.mobileOrderTimeSlots ?? [])
      .filter(
        (s) =>
          s.facilityId === fid && s.date === today && s.withinHours !== false,
      )
      .map((s) => {
        const remaining = s.capacity - s.reserved;
        const status =
          s.end <= clock
            ? "受付終了"
            : !s.enabled
              ? "受付停止"
              : remaining <= 0
                ? "満枠"
                : "受付中";
        return {
          id: s.id,
          start: s.start,
          name: s.start + "〜" + s.end,
          desc: status === "受付中" && s.start <= clock ? "今すぐ" : status,
          disabled: status !== "受付中",
        };
      });
  const [selectionError, setSelectionError] = useState("");
  function nextOrderStep() {
    if (step === 2) {
      const reason = store ? storeReason(store) : "店舗を選択してください。";
      if (reason) {
        setSelectionError(reason);
        return;
      }
    }
    if (
      step === 3 &&
      !currentSlotOptions().some(
        (option) => option.id === sid && !option.disabled,
      )
    ) {
      setSid("");
      setSelectionError(
        "選択した利用枠の受付が終了したか、満枠になりました。選び直してください。",
      );
      return;
    }
    if (step === 3)
      setChosenSlot(
        rows.mobileOrderTimeSlots?.find(
          (s) => s.id === sid && s.facilityId === fid,
        ),
      );
    setSelectionError("");
    setStep(step + 1);
  }
  const startEdit = (o: Row) => {
    setProductOpen(false);
    setChosenSlot({ id: o.slotId, start: o.start, end: o.end, date: o.date });
    setEditing(o.id);
    setFid(o.facilityId);
    setSid(o.slotId);
    setQty(
      Object.fromEntries(
        o.items.map((i) => [optionKey(i.menuId, i.drinkId), i.quantity]),
      ),
    );
    setStep(4);
    setView("モバイルオーダー");
  };
  const facilityName = (id: string) =>
    facilities.find((f) => f.id === id)?.name ?? "施設";
  const plans: Plan[] = (rows.lotteryTickets ?? [])
    .filter((t) => t.status !== "canceled")
    .map((t) => {
      const slot = (rows.lotterySlots ?? []).find(
          (s) => s.id === t.slotId && s.facilityId === t.facilityId,
        ),
        expired = t.date < today;
      return {
        facilityId: t.facilityId,
        id: t.id,
        owner: t.ownerName ?? (t.userId === userId ? userName : t.userId),
        groupId: t.groupId,
        code: t.id,
        kind: "抽選チケット",
        facility: t.facilityName || facilityName(t.facilityId),
        date: t.date,
        time: t.session ?? slot?.session ?? "",
        detail: t.title ?? slot?.title,
        state: t.status === "used" ? "使用済み" : expired ? "期限切れ" : "当選",
        ended: t.status !== "issued" || expired,
      };
    });
  for (const t of rows.firstComeTickets ?? []) {
    if (t.status === "canceled") continue;
    const expired =
      t.status === "issued" &&
      (t.date < today || (t.date === today && t.end <= clock));
    plans.push({
      facilityId: t.facilityId,
      id: t.id,
      owner: t.ownerName ?? (t.userId === userId ? userName : t.userId),
      groupId: t.groupId,
      code: t.id,
      kind: t.timed ? "時間指定先着チケット" : "先着順チケット",
      facility: t.facilityName || facilityName(t.facilityId),
      date: t.date,
      time: t.start + "〜" + t.end,
      state: states[expired ? "expired" : t.status],
      ended: t.status !== "issued" || expired,
    });
  }
  for (const o of rows.mobileOrders ?? [])
    plans.push({
      facilityId: o.facilityId,
      id: o.id,
      kind: "モバイルオーダー",
      facility: o.facilityName || facilityName(o.facilityId),
      date: o.date,
      time: o.start + "〜" + o.end,
      state: states[o.status],
      ended: ["completed", "canceled"].includes(o.status),
    });
  return (
    <RefreshData.Provider value={load}>
      {view !== "メインページ" && (
        <Button onClick={() => setView("メインページ")}>メインページへ</Button>
      )}
      <h1>{view}</h1>
      <GuestNotifications key={userId+today} uid={userId} date={today} plans={noticePlans} adapter={adapter} openOrder={id=>{setDetailOrder(id);setView("注文詳細");}}/>
      {loading && <p role="status">読み込み中…</p>}
      {loadError && <p role="alert">{loadError} <Button onClick={()=>void load().catch(()=>{})}>再読み込み</Button></p>}
      {view==="メインページ" && <Button onClick={()=>setView("同行グループ")}>同行グループのチケット・設定</Button>}
      {view==="同行グループ" && <label>共有チケットを表示するグループ<select value={chosenGroup} onChange={e=>chooseGroup(e.target.value)}><option value="">自分のチケット</option>{memberships.map(m=><option key={m.groupId} value={m.groupId}>{m.groupName}</option>)}</select></label>}
      {view === "同行グループ" && (
        <AccountGroups
          api={adapter.groups}
          uid={userId}
          name={userName}
          groups={memberships}
        />
      )}
      {["抽選", "先着順", "時間指定先着"].includes(view) && (
        <label>
          申込対象
          <select value={groupId} onChange={(e) => chooseGroup(e.target.value)}>
            <option value="">個人で取得</option>
            {memberships.map((g) => (
              <option key={g.groupId} value={g.groupId}>
                {g.groupName}
              </option>
            ))}
          </select>
        </label>
      )}
      {(view === "メインページ" || view==="同行グループ") && (
        <GuestPlans
          openOrder={(id) => {
            setDetailOrder(id);
            setView("注文詳細");
          }}
          prepareOptions={async()=>{const venues=await adapter.refresh("facilities",[]);setRows(r=>({...r,facilities:venues}));}}
          options={[
            ["抽選", "抽選チケット", "lottery"],
            ["先着順", "先着順チケット", "firstCome"],
            ["時間指定先着", "時間指定先着チケット", "timed"],
            ["モバイルオーダー", "モバイルオーダー", "mobileOrder"],
          ].filter(([, , service])=>facilities.some(f=>f[service]))}
          selectPage={(id) => {
            setTicketScreen({stage:"ticket",facility:""});
            if (id === "モバイルオーダー") fresh();
            setView(id === "history" ? "注文履歴" : id);
          }}
          plans={plans}
          cancel={(items) =>
            run("cancelPlanTickets", {
              tickets: items.map((p) => ({
                id: p.id,
                lottery: p.kind === "抽選チケット",
              })),
            }).then(()=>load())
          }
        />
      )}
      {["抽選", "先着順", "時間指定先着"].includes(view) && (
        <TicketFlow
          key={view + groupId}
          onScreen={setTicketScreen}
          lottery={view === "抽選"}
          timed={timed}
          day={today}
          tickets={choices}
          facilitiesFor={(tid) => {
            const chosen = participants.find((t) => t.id === tid);
            return facilities
              .filter((f) =>
                view === "抽選" ? f.lottery : timed ? f.timed : f.firstCome,
              )
              .map((f) => {
                const options = passSlots(f);
                return {
                  id: f.id,
                  name: f.name,
                  place: f.place,
                  reason:
                    view === "抽選"
                      ? drawReason(f, chosen)
                      : passReason(f, chosen),
                  slots:
                    view === "抽選"
                      ? draws(f).map((s) => ({
                          id: s.id,
                          time: s.session,
                          title: s.title,
                          detail: "受付 " + s.start + "〜" + s.end,
                          available: openDraw(s),
                        }))
                      : options.map((s) => ({
                          id: s.id,
                          time: s.start + "〜" + s.end,
                          remaining: s.capacity - s.issued,
                          available: true,
                        })),
                };
              });
          }}
          submitPasses={async (ids, fid, slot) => {
            const result = await run(
              timed ? "issueTimedGroup" : "issueFirstComeGroup",
              {
                memberIds: ids,
                groupId: groupId || null,
                facilityId: fid,
                expectedSlotId: slot.id,
                expectedTime: slot.time,
              },
            );
            void dailyPlans().catch(e=>setLoadError(textError(e)));
            return result.ids as string[];
          }}
          submitLottery={async (ids, fid, slot) => {
            const r = await run("lottery", {
              memberIds: ids,
              groupId: groupId || null,
              facilityId: fid,
              slotId: slot.id,
              expectedSession: slot.time,
            });
            if(r.won)void dailyPlans().catch(e=>setLoadError(textError(e)));
            return (r.ticketIds as (string | null)[]).map((code) => ({
              message: r.won
                ? "当選しました。"
                : "落選しました。この施設には再応募できません。",
              code: code ?? undefined,
            }));
          }}
        />
      )}
      {view === "モバイルオーダー" && (
        <>
          {(step === 2 || step === 3) && (
            <PullToRefresh/>
          )}
          {selectionError && <p role="alert">{selectionError}</p>}
          <p>ステップ {step - 1} / 6</p>
          <progress max="6" value={step - 1} />
          <h2>
            {
              [
                "",
                "チケットを選択",
                "店舗を選択",
                "利用時間を選択",
                "メニューを選択",
                "カート内容確認",
                "注文内容の最終確認",
                "注文確定",
              ][step]
            }
          </h2>
          {step === 2 && (
            <FacilityGroups
              facilities={facilities.filter((f) => f.mobileOrder)}
              reason={(f) => (f.id === fid ? "" : storeReason(f))}
            >
              {(f, reason) => (
                <label key={f.id} className="c-list-item">
                  <input
                    type="radio"
                    name="store"
                    disabled={!!reason}
                    checked={!reason && fid === f.id}
                    onChange={() => {
                      setFid(f.id);
                      setSid("");
                      setQty({});
                    }}
                  />{" "}
                  {f.name}　{f.place}
                  <p>{f.description}</p>
                  {reason && <p>{reason}</p>}
                </label>
              )}
            </FacilityGroups>
          )}
          {step === 3 && (
            <HourlySlotChoices
              openFirst
              value={sid}
              onChange={(id) => {
                setSid(id);
                setChosenSlot(undefined);
                setSelectionError("");
              }}
              items={currentSlotOptions()}
            />
          )}
          {step === 4 && (
            <ProductMenu
              menu={products}
              counts={qty}
              onChange={(key, n) => setQty((q) => ({ ...q, [key]: n }))}
              onDetail={setProductOpen}
            />
          )}
          {step === 6 && (
            <p>
              {store?.name}　{store?.place}
              <br />
              利用時間　{slot?.start}〜{slot?.end}
            </p>
          )}
          {step === 6 && <h3>注文内容</h3>}
          {[5, 6].includes(step) && <CartRows items={items} />}
          {!productOpen && step > 2 && (!editing || step > 4) && (
            <Button onClick={() => setStep(step === 6 ? 4 : step - 1)}>
              {step === 6
                ? "注文を修正"
                : step === 5
                  ? "メニューを修正する"
                  : "戻る"}
            </Button>
          )}
          {!productOpen && step < 6 && (
            <Button
              disabled={
                loading || !!loadError || (step === 2 && !fid) ||
                (step === 3 && !sid) ||
                (step === 4 && !items.length)
              }
              onClick={nextOrderStep}
            >
              次へ
            </Button>
          )}
          {step === 6 && (
            <Button
              onClick={() =>
                run(editing ? "editOrder" : "reserveOrder", {
                  id: editing,
                  facilityId: fid,
                  slotId: sid,
                  items: items.map(({ menuId, drinkId, quantity }) => ({
                    drinkId,
                    menuId,
                    quantity,
                  })),
                })
                  .then((result) => {
                    void dailyPlans().catch(e=>setLoadError(textError(e)));
                    setStep(7);
                    setDetailOrder(editing || String(result.id));
                    setView("注文詳細");
                  })
                  .catch(() => {})
              }
            >
              {editing ? "変更を確定" : "注文を確定"}
            </Button>
          )}
        </>
      )}
      {(view === "注文履歴" || view === "注文詳細") &&
        (rows.mobileOrders ?? [])
          .filter((o) => view === "注文履歴" || o.id === detailOrder)
          .slice()
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((o) => (
            <section className="c-list-item" key={o.id}>
              <h2>
                {o.facilityName || facilities.find((f) => f.id === o.facilityId)?.name}　
                {states[o.status]}
              </h2>
              <p>
                注文番号　{o.id}
                <br />
                {o.date}　{o.start}〜{o.end}
              </p>
              <CartRows items={o.items} />
              {o.status === "reserved" && (
                <>
                  <Button onClick={() => startEdit(o)}>注文変更</Button>
                  <Button onClick={() => action("cancelOrder", { id: o.id })}>
                    キャンセル
                  </Button>
                  <p>{arrivalRestriction(o.date, o.start, today, clock)}</p>
                  <Button
                    disabled={
                      !!arrivalRestriction(o.date, o.start, today, clock)
                    }
                    onClick={() => action("arriveOrder", { id: o.id })}
                  >
                    店舗に到着しました
                  </Button>
                </>
              )}
              {o.status === "arrived" && (
                <>
                  <CookingIndicator />
                  <strong>
                    あなたの前に{" "}
                    {
                      (rows.queuePositions ?? []).filter(
                        (q) =>
                          q.facilityId === o.facilityId &&
                          q.sequence < o.queueSequence,
                      ).length
                    }{" "}
                    組が待っています
                  </strong>
                </>
              )}
              {o.status === "ready" && (
                <>
                  <img
                    src="@/assets/mobileOrder/fastfood-box-animation.svg"
                    alt=""
                  />
                  <p role="status">
                    商品の準備ができました！
                    <br />
                    店舗の受け取りカウンターへお越しください
                  </p>
                </>
              )}
            </section>
          ))}
    </RefreshData.Provider>
  );
}
type Field = {
  key: string;
  name: string;
  type?: "number" | "time" | "date" | "checkbox" | "text";
  value?: string | number | boolean;
  options?: { value: string; label: string }[];
};
function Editor({
  title,
  fields,
  onSave,
}: {
  title: string;
  fields: Field[];
  onSave: (data: Record<string, unknown>) => Promise<unknown>;
}) {
  const [revision, revise] = useState(0);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const data = Object.fromEntries(
      fields.map((f) => [
        f.key,
        f.type === "checkbox"
          ? form.has(f.key)
          : f.type === "number"
            ? Number(form.get(f.key))
            : form.get(f.key),
      ]),
    );
    onSave(data)
      .then(() => revise((v) => v + 1))
      .catch(() => {});
  }
  return (
    <details className="c-list-item">
      <summary>{title}</summary>
      <form key={revision} onSubmit={submit} className="l-form-grid">
        {fields.map((f) => (
          <label key={f.key} className="c-field">
            {f.name}
            {f.options ? (
              <select name={f.key} defaultValue={String(f.value ?? "")}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === "checkbox" ? (
              <input
                type="checkbox"
                name={f.key}
                defaultChecked={f.value === true}
              />
            ) : (
              <input
                type={f.type ?? "text"}
                name={f.key}
                defaultValue={String(f.value ?? "")}
                required
              />
            )}
          </label>
        ))}
        <button className="c-button" type="submit">
          保存する
        </button>
      </form>
    </details>
  );
}
const infoFields = (r: Row = {}): Field[] => [
  {
    key: "kind",
    name: "施設種別",
    value: kindOf(r),
    options: Object.entries(kindLabels).map(([value, label]) => ({
      value,
      label: String(label),
    })),
  },
  { key: "name", name: "施設名", value: r.name },
  { key: "description", name: "説明", value: r.description },
  { key: "place", name: "場所", value: r.place },
  { key: "open", name: "運営開始", type: "time", value: r.open ?? "10:00" },
  { key: "close", name: "運営終了", type: "time", value: r.close ?? "18:00" },
];
function Administration({ rows, run }: { rows: Rows; run: Run }) {
  const facilities = rows.facilities ?? [],
    users = rows.users ?? [];
  return (
    <>
      <h1>運営ダッシュボード</h1>
      <p>登録施設　{facilities.length}件</p>
      <h2>運営施設・権限管理</h2>
      {users.map((u) => (
        <details key={u.id}>
          <summary>
            {u.displayName ?? u.name}　{roleNames[u.role]}
          </summary>
          <Editor
            title="ロールを編集"
            fields={[
              {
                key: "role",
                name: "ロール",
                value: u.role,
                options: Object.entries(roleNames).map(([value, label]) => ({
                  value,
                  label,
                })),
              },
              {
                key: "facilityManager",
                name: "キャストに担当施設の管理を許可",
                type: "checkbox",
                value: u.facilityManager === true,
              },
            ]}
            onSave={(p) => run("setRole", { ...p, userId: u.id })}
          />
        </details>
      ))}
    </>
  );
}
function Scanner({ run }: { run: Run }) {
  const [mode, setMode] = useState("check"),
    [value, setValue] = useState(""),
    [camera, setCamera] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    if (!camera) return;
    let active = true,
      controls: { stop: () => void } | undefined;
    import("@zxing/browser")
      .then(async ({ BrowserQRCodeReader }) => {
        if (!active) return;
        const reader = new BrowserQRCodeReader();
        controls = await reader.decodeFromVideoDevice(
          undefined,
          "entry-scanner",
          (result, _, ctl) => {
            if (!result || !active) return;
            active = false;
            ctl.stop();
            setValue(result.getText());
            setCamera(false);
          },
        );
        if (!active) controls.stop();
      })
      .catch((e) => {
        if (active) {
          setError(textError(e));
          setCamera(false);
        }
      });
    return () => {
      active = false;
      controls?.stop();
    };
  }, [camera]);
  return (
    <section>
      <h2>チケットスキャン</h2>
      <label className="c-field">
        認証モード
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="check">有効性確認</option>
          <option value="use">施設利用認証</option>
        </select>
      </label>
      <Button onClick={() => setCamera(!camera)}>
        {camera ? "カメラを閉じる" : "カメラを起動"}
      </Button>
      {camera && <video id="entry-scanner" style={{ maxWidth: "100%" }} />}
      {error && <p role="alert">{error}</p>}
      <label className="c-field">
        チケットID
        <input value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <Button
        disabled={!value.trim()}
        onClick={() => run("scan", { mode, id: value.trim() }).catch(() => {})}
      >
        読み取り結果を確認
      </Button>
    </section>
  );
}
function Management({
  f,
  rows,
  role,
  today,
  run,
}: {
  f: Row;
  rows: Rows;
  role: string;
  today: string;
  run: Run;
}) {
  const act = (name: EntryAction, p: Record<string, unknown>) =>
    run(name, { ...p, facilityId: f.id });
  const orders = (rows.mobileOrders ?? []).filter((o) => o.facilityId === f.id),
    arrived = orders
      .filter((o) => o.status === "arrived")
      .sort((a, b) => a.queueSequence - b.queueSequence),
    ready = orders.filter((o) => o.status === "ready");
  const hours = (mobile: boolean): Field[] => [
    { key: "date", name: "利用日", type: "date", value: today },
    {
      key: "start",
      name: "利用開始",
      type: "time",
      value: mobile ? "11:30" : "12:00",
    },
    {
      key: "end",
      name: "利用終了",
      type: "time",
      value: mobile ? "13:00" : "17:00",
    },
    { key: "capacity", name: "各枠の定員", type: "number", value: 4 },
    ...(!mobile
      ? [
          {
            key: "issueStart",
            name: "発券開始",
            type: "time" as const,
            value: f.issueStart ?? "10:00",
          },
          {
            key: "issueEnd",
            name: "発券終了",
            type: "time" as const,
            value: f.issueEnd ?? "17:00",
          },
        ]
      : []),
  ];
  const slots = (rows.lotterySlots ?? []).filter((s) => s.facilityId === f.id);
  return (
    <>
      <h1>{f.name}</h1>
      {role !== "staff" && (
        <>
          <Editor
            title="施設詳細情報を編集"
            fields={infoFields(f)}
            onSave={(p) => act("editFacility", p)}
          />
          {role === "admin" && (
            <Editor
              title="施設担当を付与・解除"
              fields={[
                {
                  key: "userId",
                  name: "担当者",
                  options: (rows.users ?? [])
                    .filter((u) => u.role === "cast")
                    .map((u) => ({
                      value: u.id,
                      label: u.displayName ?? u.name,
                    })),
                },
                {
                  key: "enabled",
                  name: "この施設を担当する",
                  type: "checkbox",
                },
              ]}
              onSave={(p) => act("assign", p)}
            />
          )}
          <Editor
            title="取り扱いサービス設定"
            fields={Object.entries({
              lottery: "抽選チケット",
              firstCome: "先着順チケット",
              ...(kindOf(f) === "shop"
                ? { timed: "時間指定先着チケット" }
                : {}),
              ...(kindOf(f) === "restaurant"
                ? { mobileOrder: "モバイルオーダー" }
                : {}),
            }).map(([key, name]) => ({
              key,
              name,
              type: "checkbox",
              value: f[key],
            }))}
            onSave={(p) => act("setServices", p)}
          />
          {f.lottery &&
            [...slots, {}].map((s) => (
              <Editor
                key={s.id ?? "new"}
                title={s.id ? s.title + "を編集" : "抽選枠を追加"}
                fields={[
                  {
                    key: "date",
                    name: "利用日",
                    type: "date",
                    value: s.date ?? today,
                  },
                  { key: "title", name: "公演名", value: s.title },
                  {
                    key: "session",
                    name: "開演",
                    type: "time",
                    value: s.session ?? "14:00",
                  },
                  {
                    key: "start",
                    name: "抽選開始",
                    type: "time",
                    value: s.start ?? "10:00",
                  },
                  {
                    key: "end",
                    name: "抽選終了",
                    type: "time",
                    value: s.end ?? "13:00",
                  },
                  {
                    key: "probability",
                    name: "当選確率（%）",
                    type: "number",
                    value: s.probability ?? 75,
                  },
                  {
                    key: "capacity",
                    name: "当選上限枚数",
                    type: "number",
                    value: s.capacity ?? 80,
                  },
                ]}
                onSave={(p) =>
                  act("setLotterySlot", s.id ? { ...p, slotId: s.id } : p)
                }
              />
            ))}
          {f.timed && (
            <TimedSettings
              key={f.id}
              config={f.timedConfig ?? timedDefaults}
              date={today}
              save={(c, date) =>
                act("setTimedHours", {
                  date,
                  start: c.slotStart,
                  end: c.slotEnd,
                  issueStart: c.start,
                  issueEnd: c.end,
                  interval: c.interval,
                  capacity: c.capacity,
                })
              }
            />
          )}
          {f.firstCome && (
            <Editor
              title="先着順の発券設定"
              fields={hours(false)}
              onSave={(p) => act("setFirstComeHours", p)}
            />
          )}
          {(f.firstCome || f.timed || f.lottery) && (
            <details>
              <summary>応募者・取得者一覧</summary>
              {[
                ...(rows.lotteryApplications ?? []),
                ...(rows.firstComeTickets ?? []),
              ]
                .filter((r) => r.facilityId === f.id)
                .map((r) => (
                  <p key={r.id}>
                    {r.userId}　
                    {r.start ?? slots.find((s) => s.id === r.slotId)?.title}　
                    {new Date(r.createdAt).toLocaleString("ja-JP", {
                      timeZone: "Asia/Tokyo",
                    })}
                    　{states[r.status]}　{r.ticketId ?? r.id}　
                    {r.ticketId &&
                      states[
                        (rows.lotteryTickets ?? []).find(
                          (t) => t.id === r.ticketId,
                        )?.status
                      ]}
                  </p>
                ))}
            </details>
          )}
          {f.mobileOrder && (
            <>
              <Editor
                title="受付時間帯を設定"
                fields={hours(true)}
                onSave={(p) => act("setMobileHours", p)}
              />
              {(rows.mobileOrderTimeSlots ?? [])
                .filter((s) => s.facilityId === f.id && s.withinHours !== false)
                .map((s) => (
                  <Editor
                    key={s.id}
                    title={
                      s.date +
                      " " +
                      s.start +
                      "〜" +
                      s.end +
                      "　予約 " +
                      s.reserved +
                      " / " +
                      s.capacity +
                      "名"
                    }
                    fields={[
                      {
                        key: "enabled",
                        name: "受付する",
                        type: "checkbox",
                        value: s.enabled,
                      },
                      {
                        key: "capacity",
                        name: "利用者数上限",
                        type: "number",
                        value: s.capacity,
                      },
                    ]}
                    onSave={(p) => act("setMobileSlot", { ...p, slotId: s.id })}
                  />
                ))}
              <MenuManager
                key={f.id}
                items={
                  (rows.menus ?? []).filter(
                    (i) => i.facilityId === f.id && i.active !== false,
                  ) as Menu[]
                }
                save={(item) => act("setMenu", { ...item, menuId: item.id })}
                remove={(item) => act("deleteMenu", { menuId: item.id })}
              />
            </>
          )}
        </>
      )}
      {f.mobileOrder && (
        <>
          <h2>注文受付・調理</h2>
          <p>
            準備待ち {arrived.length}組　準備完了 {ready.length}組　受け取り完了{" "}
            {orders.filter((o) => o.status === "completed").length}組
          </p>
          {role !== "staff" &&
            arrived.map((o, i) => (
              <section key={o.id} className="c-list-item">
                <strong>
                  {i + 1}番　{o.userName}
                </strong>
                <p>
                  注文番号　{o.id}　{o.start}〜{o.end}
                </p>
                <CartRows items={o.items} />
                <Button
                  onClick={() =>
                    act("readyOrder", { id: o.id }).catch(() => {})
                  }
                >
                  準備完了
                </Button>
              </section>
            ))}
          <h2>受け取り待ち</h2>
          {ready.map((o) => (
            <section key={o.id} className="c-list-item">
              <p>
                {o.userName}　注文番号 {o.id}
              </p>
              <CartRows items={o.items} />
              <Button
                onClick={() =>
                  act("completeOrder", { id: o.id }).catch(() => {})
                }
              >
                受け取り完了
              </Button>
            </section>
          ))}
        </>
      )}
    </>
  );
}
