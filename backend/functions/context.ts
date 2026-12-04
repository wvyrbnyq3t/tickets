import type { DocumentData, DocumentReference, Firestore, Transaction } from "firebase-admin/firestore";

// 同一トランザクションで使う参照と、検証済みの操作情報を各処理へ渡す。
export interface OperationContext {
  db: Firestore;
  tx: Transaction;
  uid: string;
  today: string;
  clock: string;
  jst: string;
  p: DocumentData;
  ref: (collection: string, id: string, facilityId?: string) => DocumentReference;
  get: (ref: DocumentReference) => Promise<DocumentData>;
  facility: (id: string, service: string) => Promise<DocumentData>;
  memberIds: string[];
  names: Map<string,string>;
  now: number;
  random: number;
  user: DocumentData;
  owned: (record: DocumentData) => void;
}
