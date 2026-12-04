export type Status =
  "reserved" | "arrived" | "ready" | "completed" | "canceled";
export interface Menu {
  orderTypes?:string[];
  saleStart?:string;
  saleEnd?:string;
  category?:string;
  imageUrl?:string;
  productName?:string;
  drinkName?:string;
  productId?:string;
  drinkId?:string;
  id: string;
  name: string;
  description: string;
  price: number;
}
export interface Line extends Menu {
  quantity: number;
}
export interface TimeSlot {
  time: string;
  enabled: boolean;
  capacity: number;
}
export interface Schedule {
  start: string;
  end: string;
  slots: TimeSlot[];
}
export interface Order {
  id: string;
  number: number;
  facilityId: string;
  facilityName: string;
  place: string;
  ticketId?: string;
  ticketCode?: string;
  userId: string;
  userName: string;
  date: string;
  time: string;
  lines: Line[];
  total: number;
  partySize: number;
  status: Status;
  createdAt: string;
  arrivedAt?: string;
  queueOrder?: number;
  readyAt?: string;
  completedAt?: string;
  canceledAt?: string;
}
export interface State {
  schedules: Record<string, Schedule>;
  orders: Order[];
  nextNumber: number;
  nextQueue: number;
}
export interface Facility {
  id: string;
  name: string;
  place: string;
  desc: string;
  mobile: boolean;
  menu?: unknown;
}
export interface Ticket {
  id: string;
  code: string;
  date: string;
  admitted: boolean;
  name?: string;
}
export interface Actor {
  role: string;
  userId: string;
  facilityId: string;
}
