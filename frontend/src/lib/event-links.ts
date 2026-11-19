type CalendarEvent = { event_date?: string; event_time?: string; title: string; location?: string };

export function mapLink(location: string): string {
  return "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: location });
}

export function calendarLink(event: CalendarEvent): string | null {
  const date = event.event_date;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const timed = !!event.event_time && /^\d{2}:\d{2}$/.test(event.event_time);
  const start = new Date(date + "T" + (timed ? event.event_time : "00:00") + ":00Z");
  if (!Number.isFinite(start.getTime())) return null;
  const end = new Date(start.getTime() + (timed ? 60 : 1440) * 60_000);
  const format = (d: Date) => d.toISOString().slice(0, timed ? 19 : 10).replace(/[-:]/g, "");
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({
    action: "TEMPLATE", text: event.title, ctz: "Asia/Bishkek",
    dates: format(start) + "/" + format(end), location: event.location || "",
  });
}
