import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Parses a "YYYY-MM-DD" string as local midnight to avoid UTC timezone shift.
// new Date("2025-05-03T00:00:00") is UTC, which in UTC-3 renders as May 2 at 21h.
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}
