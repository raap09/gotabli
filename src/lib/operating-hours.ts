export type DayPeriod = { open: string; close: string; open2?: string; close2?: string };
export type OperatingDays = Record<string, DayPeriod>;

const DAY_MAP: Record<number, string> = {
  0: "sunday",
  1: "monday",
  2: "tuesday",
  3: "wednesday",
  4: "thursday",
  5: "friday",
  6: "saturday",
};

export const getDayKeyFromDate = (dateStr: string): string => {
  const [year, month, day] = dateStr.split("-").map(Number);
  return DAY_MAP[new Date(year, month - 1, day).getDay()] ?? "";
};

export const getOperatingHoursForDay = (
  operatingDays: OperatingDays,
  dateStr: string
): DayPeriod | null => {
  const dayKey = getDayKeyFromDate(dateStr);
  return operatingDays[dayKey] ?? null;
};

/** Generate time slots for a single period */
const generateSlotsForPeriod = (
  openTime: string,
  closeTime: string,
  intervalMinutes: number
): string[] => {
  const slots: string[] = [];
  const [openH, openM] = openTime.split(":").map(Number);
  const [closeH, closeM] = closeTime.split(":").map(Number);
  const startMin = openH * 60 + openM;
  let endMin = closeH * 60 + closeM;

  // Handle overnight hours (e.g. 18:00 - 01:00)
  if (endMin <= startMin) {
    endMin += 24 * 60;
  }

  for (let m = startMin; m < endMin; m += intervalMinutes) {
    const h = Math.floor(m / 60) % 24;
    const min = m % 60;
    slots.push(`${h.toString().padStart(2, "0")}:${min.toString().padStart(2, "0")}`);
  }

  return slots;
};

export const generateTimeSlotsForDay = (
  operatingDays: OperatingDays,
  dateStr: string,
  intervalMinutes = 30
): string[] => {
  const hours = getOperatingHoursForDay(operatingDays, dateStr);
  if (!hours) return [];

  const slots = generateSlotsForPeriod(hours.open, hours.close, intervalMinutes);

  // Add second period if defined
  if (hours.open2 && hours.close2) {
    const slots2 = generateSlotsForPeriod(hours.open2, hours.close2, intervalMinutes);
    // Merge and deduplicate, maintaining order
    const slotSet = new Set(slots);
    for (const s of slots2) {
      if (!slotSet.has(s)) {
        slots.push(s);
      }
    }
  }

  return slots;
};

export const isOperatingDay = (operatingDays: OperatingDays, dateStr: string): boolean => {
  return getOperatingHoursForDay(operatingDays, dateStr) !== null;
};

/** Format operating hours for display, e.g. "12:00–15:00 • 19:00–23:00" */
export const formatOperatingHours = (period: DayPeriod): string => {
  let text = `${period.open}–${period.close}`;
  if (period.open2 && period.close2) {
    text += ` • ${period.open2}–${period.close2}`;
  }
  return text;
};
