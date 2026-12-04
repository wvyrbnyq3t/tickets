import { useEffect, useState } from "react";

import {changes,type Notice} from "../features/actionFeedback";
export function ActionFeedback() {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let pending = 0;
    const receive = (event: Event) => {
      const next = (event as CustomEvent<Notice>).detail;
      pending += next.state === "pending" ? 1 : -1;
      if (pending > 0 && next.state === "success") return;
      clearTimeout(timer);
      setNotice(next);
      if (next.state === "success") timer = setTimeout(() => setNotice(null), 3500);
    };
    changes.addEventListener("feedback", receive);
    return () => { clearTimeout(timer); changes.removeEventListener("feedback", receive); };
  }, []);
  return <aside className="c-feedback" aria-label="操作結果">
    <div role="status">{notice && notice.state !== "failure" && <span data-state={notice.state}>{notice.text}</span>}</div>
    <div role="alert">{notice?.state === "failure" && <span data-state="failure">{notice.text}<button onClick={() => setNotice(null)} aria-label="通知を閉じる">×</button></span>}</div>
  </aside>;
}
