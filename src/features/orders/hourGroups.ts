export interface SlotChoice {
  id: string;
  start: string;
  name: string;
  desc: string;
  disabled: boolean;
}

export function availableHours(slots: SlotChoice[]) {
  const hours = new Map<string, SlotChoice[]>();
  for (const slot of [...slots].sort((a,b) => a.start.localeCompare(b.start))) {
    const hour = slot.start.slice(0,2) + ":00";
    if (!hours.has(hour)) hours.set(hour, []);
    hours.get(hour)!.push(slot);
  }
  return [...hours].filter(([,group]) => group.some(slot => !slot.disabled));
}
