import { Choices } from "./Choices";

export interface AccountChoice {
  id: string;
  label: string;
  restriction?: string;
}

export function AccountChoices({members,value,onChange}: {
  members: AccountChoice[];
  value: readonly string[];
  onChange: (uid:string)=>void;
}) {
  return <Choices value={value} onChange={onChange} items={members.map(member=>({
    id:member.id,name:member.label,desc:member.restriction ?? "",disabled:Boolean(member.restriction),
  }))}/>;
}
