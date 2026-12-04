import {usePullToRefresh} from "../hooks/usePullToRefresh";
export function PullToRefresh({onRefresh}:{onRefresh?:()=>void}={}){
 const status=usePullToRefresh(onRefresh);
 return <div role="status" className="c-pull-status">{status}</div>;
}
