/**
 * Daftar tanggal hari libur nasional Indonesia (format YYYY-MM-DD, WIB).
 * Hanya libur nasional resmi — TIDAK termasuk cuti bersama.
 * Dapat diperbarui setiap tahun sesuai SKB 3 Menteri.
 */
export const INDONESIA_HOLIDAYS = new Set<string>([
  // 2025
  "2025-01-01",
  "2025-01-27",
  "2025-01-29",
  "2025-03-29",
  "2025-03-31",
  "2025-04-01",
  "2025-04-18",
  "2025-05-01",
  "2025-05-12",
  "2025-05-29",
  "2025-06-01",
  "2025-06-06",
  "2025-06-27",
  "2025-08-17",
  "2025-09-05",
  "2025-12-25",
  // 2026
  "2026-01-01",
  "2026-01-16",
  "2026-02-17",
  "2026-03-19",
  "2026-03-21",
  "2026-03-22",
  "2026-04-03",
  "2026-05-01",
  "2026-05-14",
  "2026-05-27",
  "2026-05-31",
  "2026-06-01",
  "2026-06-16",
  "2026-08-17",
  "2026-08-25",
  "2026-12-25",
  // 2027
  "2027-01-01",
  "2027-02-06",
  "2027-03-09",
  "2027-03-10",
  "2027-03-26",
  "2027-05-01",
  "2027-05-06",
  "2027-05-17",
  "2027-05-20",
  "2027-06-01",
  "2027-06-06",
  "2027-08-17",
  "2027-12-25",
]);

export function isHolidayOrWeekend(
  wibDateKey: string,
  dayOfWeek: number,
  extraHolidays?: ReadonlySet<string>
): boolean {
  if (dayOfWeek === 0 || dayOfWeek === 6) return true;
  if (INDONESIA_HOLIDAYS.has(wibDateKey)) return true;
  if (extraHolidays?.has(wibDateKey)) return true;
  return false;
}
