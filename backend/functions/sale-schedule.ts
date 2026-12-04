export function defaultSaleStart(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const previousEnd = new Date(Date.UTC(year, month - 1, 0));
  previousEnd.setUTCDate(Math.min(day, previousEnd.getUTCDate()));
  return previousEnd.toISOString().slice(0, 10) + "T09:00";
}

export function saleStatus(sale: {status: string; scheduled?: boolean; startsAt?: string}, nowJst: string) {
  return sale.status === "preOpen" && sale.scheduled && sale.startsAt !== undefined && nowJst >= sale.startsAt
    ? "open" : sale.status;
}
