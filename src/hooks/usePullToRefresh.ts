import {useContext,useEffect,useRef,useState} from "react";
import {RefreshData} from "../context/RefreshData";
export function usePullToRefresh(onRefresh?:()=>void){
 const refresh=useContext(RefreshData),latest=useRef(refresh);
 const after=useRef(onRefresh);after.current=onRefresh;
 latest.current=refresh;
 const [status,setStatus]=useState("");
 useEffect(()=>{
   let start:Touch|undefined,armed=false,blocked=false,active=true;
   let timer:number|undefined;
   const top=()=> (document.scrollingElement?.scrollTop??0)<=0;
   function begin(e:TouchEvent){
     if(blocked||e.touches.length!==1||!top()||!(e.target instanceof Element)||!e.target.closest("main"))return;
     for(let node:Element|null=e.target;node;node=node.parentElement) {
       if(node.scrollTop>0 && node.scrollHeight>node.clientHeight)return;
     }
     clearTimeout(timer);start=e.touches[0];armed=false;
   }
   function move(e:TouchEvent){
     if(!start)return;
     const y=e.touches[0].clientY-start.clientY,x=e.touches[0].clientX-start.clientX;
     if(e.touches.length!==1||!top()||y<0||Math.abs(x)>Math.abs(y)){cancel();return}
     if(y<8){armed=false;setStatus("");return;}
     if(e.cancelable)e.preventDefault();
     armed=y>=72;
     setStatus(armed?"離して更新":"下に引いて更新");
   }
   function cancel(){start=undefined;armed=false;if(!blocked)setStatus("")}
   async function end(){
     if(!start)return;
     start=undefined;
     if(!armed||blocked){setStatus("");return}
     armed=false;blocked=true;setStatus("更新中…");
     try{await latest.current();if(active){requestAnimationFrame(()=>{if(active)after.current?.()});setStatus("更新しました。")}}
     catch{if(active)setStatus("更新できませんでした。もう一度お試しください。")}
     finally{blocked=false;if(active)timer=window.setTimeout(()=>setStatus(""),2000)}
   }
   const root=document.documentElement,old=root.style.overscrollBehaviorY;root.style.overscrollBehaviorY="contain";
   document.addEventListener("touchstart",begin,{passive:true});document.addEventListener("touchmove",move,{passive:false});
   document.addEventListener("touchend",end);document.addEventListener("touchcancel",cancel);
   return ()=>{active=false;clearTimeout(timer);root.style.overscrollBehaviorY=old;document.removeEventListener("touchstart",begin);document.removeEventListener("touchmove",move);document.removeEventListener("touchend",end);document.removeEventListener("touchcancel",cancel)};
 },[]);
 return status;
}
