type UpdateDate = string | null | undefined;

function parseUpdateDate(value: UpdateDate): number {
  if (!value || !/^\d{4}-\d{2}-\d{2}(?:$|[T ])/.test(value)) return NaN;
  const calendarDate = value.slice(0, 10);
  const midnight = Date.parse(calendarDate);
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== calendarDate) return NaN;
  if (value.length === 10) return midnight;

  // Normalize PostgreSQL timestamps and the catalogue's UTC display strings.
  const timestamp = value.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  return /(?:Z|[+-]\d{2}:?\d{2})$/.test(timestamp) ? Date.parse(timestamp) : NaN;
}

export function latestDataUpdate(values: Iterable<UpdateDate>): string | null {
  let latest = -Infinity;
  for (const value of values) {
    const timestamp = parseUpdateDate(value);
    if (timestamp > latest) latest = timestamp;
  }
  return Number.isFinite(latest) ? new Date(latest).toISOString() : null;
}

const updateDateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDataUpdate(value: UpdateDate) {
  const timestamp = parseUpdateDate(value);
  return Number.isFinite(timestamp) ? updateDateFormat.format(timestamp) : null;
}
