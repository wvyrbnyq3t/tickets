import {collection,collectionGroup,deleteDoc,doc,getDoc,onSnapshot,query,setDoc,where,writeBatch,type Firestore} from "firebase/firestore";

export type Membership={groupId:string;groupName:string;inviteCode:string;userId:string;displayName:string};
export function accountGroups(db:Firestore){
  const member=(groupId:string,uid:string)=>doc(db,"accountGroups",groupId,"accountMembers",uid);
  return {
    watchMine(uid:string,next:(rows:Membership[])=>void,error:(e:Error)=>void){
      return onSnapshot(query(collectionGroup(db,"accountMembers"),where("userId","==",uid)),s=>next(s.docs.map(d=>d.data() as Membership)),error);
    },
    watchMembers(id:string,next:(rows:Membership[])=>void,error:(e:Error)=>void){
      return onSnapshot(collection(db,"accountGroups",id,"accountMembers"),s=>next(s.docs.map(d=>d.data() as Membership)),error);
    },
    async create(userId:string,displayName:string,name:string){
      const groupName=name.trim();
      if(!groupName || groupName.length>80)throw Error("グループ名は1〜80文字で入力してください。");
      const group=doc(collection(db,"accountGroups")),inviteCode=crypto.randomUUID();
      const batch=writeBatch(db);
      batch.set(group,{groupName,inviteCode,createdBy:userId});
      batch.set(doc(db,"groupInvites",inviteCode),{groupId:group.id,groupName});
      batch.set(member(group.id,userId),{groupId:group.id,groupName,inviteCode,userId,displayName});
      await batch.commit();
    },
    async join(userId:string,displayName:string,code:string){
      const inviteCode=code.trim();
      if(!/^[\da-f-]{36}$/i.test(inviteCode))throw Error("招待コードを確認してください。");
      const invite=(await getDoc(doc(db,"groupInvites",inviteCode))).data();
      if(!invite)throw Error("招待が見つかりません。");
      await setDoc(member(invite.groupId,userId),{groupId:invite.groupId,groupName:invite.groupName,inviteCode,userId,displayName});
    },
    leave:(groupId:string,userId:string)=>deleteDoc(member(groupId,userId))
  };
}
