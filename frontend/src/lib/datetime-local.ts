/** Convert a UTC API timestamp into a local datetime-local input value.
 * FastAPI's legacy naive DATETIME response is UTC, never browser-local.
 */
export function utcToLocalInput(utc: string | null | undefined): string {
  if (!utc) return "";
  const explicitZone = /(?:Z|[+-]\\d{2}:\\d{2})$/i.test(utc);
  const moment = new Date(explicitZone ? utc : utc + "Z");
  if (Number.isNaN(moment.getTime())) return "";
  const shifted = new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

/** datetime-local has no timezone: the browser interprets it as local. */
export function localInputToUtc(local: string): string | null {
  if (!local) return null;
  const moment = new Date(local);
  if (Number.isNaN(moment.getTime())) throw new Error("Invalid publication date");
  return moment.toISOString();
}
