import type { DateRange } from "../components/ui/DateRangePicker";

/** Returns the current calendar month as an inclusive date range. */
export function getDefaultRange(): DateRange {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    from: from.toLocaleDateString("en-CA"),
    to: now.toLocaleDateString("en-CA"),
  };
}

/** Filters records whose date field falls within an inclusive date range. */
export function filterByDateRange<T>(
  items: T[],
  getDate: (item: T) => string | Date | null | undefined,
  range: DateRange,
): T[] {
  if (!range.from && !range.to) return items;
  const from = range.from ? new Date(`${range.from}T00:00:00`) : null;
  const to = range.to ? new Date(`${range.to}T23:59:59`) : null;
  return items.filter((item) => {
    const raw = getDate(item);
    if (!raw) return false;
    const date = typeof raw === "string" ? new Date(raw) : raw;
    return !(from && date < from) && !(to && date > to);
  });
}
