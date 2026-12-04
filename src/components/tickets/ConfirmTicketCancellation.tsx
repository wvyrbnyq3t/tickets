import {useId} from "react";
import { useRef } from "react";

interface Props {
  facility: string;
  schedule: string;
  count: number;
  busy?: boolean;
  onConfirm: () => void;
}

export function ConfirmTicketCancellation({ facility, schedule, count, busy, onConfirm }: Props) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="c-button c-button--primary" disabled={busy || !count}
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>キャンセルする</button>
    <dialog ref={dialog} aria-labelledby={titleId}>
      <h2 id={titleId}>選択した{count}枚をキャンセルしますか？</h2>
      <p>{facility}</p><p>{schedule}</p>
      <div className="l-form-actions">
        <button type="button" autoFocus className="c-button" onClick={() => dialog.current?.close()}>選択に戻る</button>
        <button type="button" className="c-button c-button--primary" disabled={busy || !count}
          onClick={() => { dialog.current?.close(); onConfirm(); }}>キャンセルを確定する</button>
      </div>
    </dialog>
  </>;
}
