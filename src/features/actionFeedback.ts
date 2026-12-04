export type Notice = { state: "pending" | "success" | "failure"; text: string };
export const changes = new EventTarget();
function notify(state: Notice["state"], text: string) {
  changes.dispatchEvent(new CustomEvent<Notice>("feedback", { detail: { state, text } }));
}
export function beginAction() {
  notify("pending", "処理中です…");
  return {
    success: () => notify("success", "操作が完了しました。"),
    failure: (error: unknown) => notify("failure", "操作に失敗しました。" + (error instanceof Error ? error.message : "")),
  };
}
