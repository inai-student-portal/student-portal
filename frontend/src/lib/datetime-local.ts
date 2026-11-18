/** All publication times are entered as Bishkek time (UTC+06:00).
 * The older database stores UTC timestamps without an explicit zone.
 * This fixed offset is intentional: editors may work outside Kyrgyzstan.
 */
const BISHKEK_OFFSET_MS = 6 * 60 * 60 * 1000;

export function utcToLocalInput(utc: string | null | undefined): string {
  if (!utc) return "";
  const hasZone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(utc);
  const date = new Date(hasZone ? utc : utc + "Z");
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() + BISHKEK_OFFSET_MS).toISOString().slice(0, 16);
}

export function localInputToUtc(local: string): string | null {
  if (!local) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(local)) {
    throw new Error("Invalid publication date");
  }
  const full = local.length === 16 ? local + ":00" : local;
  const date = new Date(full + "+06:00");
  if (Number.isNaN(date.getTime())) throw new Error("Invalid publication date");
  return date.toISOString();
}
