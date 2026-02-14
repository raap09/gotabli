type OperatingDays = Record<string, { open: string; close: string }>;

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
  const date = new Date(dateStr + "T00:00:00");
  return DAY_MAP[date.getDay()] ?? "";
};

export const getOperatingHoursForDay = (
  operatingDays: OperatingDays,
  dateStr: string
): { open: string; close: string } | null => {
  const dayKey = getDayKeyFromDate(dateStr);
  return operatingDays[dayKey] ?? null;
};

export const generateTimeSlotsForDay = (
  operatingDays: OperatingDays,
  dateStr: string,
  intervalMinutes = 30
): string[] => {
  const hours = getOperatingHoursForDay(operatingDays, dateStr);
  if (!hours) return [];

  const slots: string[] = [];
  const [openH, openM] = hours.open.split(":").map(Number);
  const [closeH, closeM] = hours.close.split(":").map(Number);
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

export const isOperatingDay = (operatingDays: OperatingDays, dateStr: string): boolean => {
  return getOperatingHoursForDay(operatingDays, dateStr) !== null;
};
