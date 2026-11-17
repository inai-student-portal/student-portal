/** API calendar-only dates are YYYY-MM-DD, *not* UTC timestamps.
 * Build local noon to avoid a day shift in America/Europe and at DST edges.
 */
export function formatCalendarDate(day: string | null | undefined, locale: string): string {
  if (!day || !/^\\d{4}-\\d{2}-\\d{2}$/.test(day)) return "";
  const [year, month, date] = day.split("-").map(Number);
  const local = new Date(year, month - 1, date, 12);
  if (local.getFullYear() !== year || local.getMonth() !== month - 1 ||
      local.getDate() !== date) return "";
  return local.toLocaleDateString(locale);
}
