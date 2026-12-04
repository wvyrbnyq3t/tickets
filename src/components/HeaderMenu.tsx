import {useId,useRef,type ReactNode} from "react";
import {Button} from "./Button";
export function HeaderMenu({children}:{children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null),title=useId();
 return <><div className="l-header-menu"><Button className="c-menu-trigger" aria-label="メニューを開く" aria-haspopup="dialog" onClick={()=>ref.current?.showModal()}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg></Button></div>
 <dialog ref={ref} aria-labelledby={title} className="p-header-menu"><div className="p-header-menu__heading"><h2 id={title}>メニュー</h2><Button size="sm" onClick={()=>ref.current?.close()}>閉じる</Button></div>{children}</dialog></>;
}
