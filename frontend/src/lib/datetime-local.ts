/** All publication times are entered as Bishkek time (UTC+06:00).
 * The older database stores UTC timestamps without an explicit zone.
 * This fixed offset is intentional: editors may work outside Kyrgyzstan.
 */
const BISHKEK_OFFSET_MS = 6 * 60 * 60 * 1000;

export function parseApiUtc(utc: string | null | undefined): Date | null {
  if (!utc) return null;
  const hasZone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(utc);
  const date = new Date(hasZone ? utc : utc + "Z");
  return Number.isNaN(date.getTime()) ? null : date;
}

export function utcToLocalInput(utc: string | null | undefined): string {
  const date = parseApiUtc(utc);
  if (!date) return "";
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

export function newsPublicationLabel(status: string | null, date: string): string {
  if (status === "archived") return "Снято с публикации";
  if (status !== "published") return "Черновик";
  try {
    const utc = localInputToUtc(date);
    return utc && new Date(utc).getTime() > Date.now() ? "Запланировано" : "Опубликовано";
  } catch { return "Опубликовано"; }
}

export function previewPublicationDate(local: string): string | null {
  try { return localInputToUtc(local); }
  catch { return null; }
}
