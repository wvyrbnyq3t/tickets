import {createContext} from "react";
export const RefreshData=createContext<()=>Promise<void>>(async()=>{});
