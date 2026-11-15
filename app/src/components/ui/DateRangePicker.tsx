import { useState, useRef, useEffect } from "react";
import { Calendar, ChevronDown, X } from "lucide-react";

export interface DateRange {
  from: string; // ISO date string "YYYY-MM-DD"
  to: string; // ISO date string "YYYY-MM-DD"
}

const PRESETS = [
  {
    label: "Today",
    getValue: (): DateRange => {
      const d = toLocal(new Date());
      return { from: d, to: d };
    },
  },
  {
    label: "Yesterday",
    getValue: (): DateRange => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      const s = toLocal(d);
      return { from: s, to: s };
    },
  },
  {
    label: "This Week",
    getValue: (): DateRange => {
      const now = new Date();
      const day = now.getDay();
      const mon = new Date(now);
      mon.setDate(now.getDate() - ((day + 6) % 7));
      return { from: toLocal(mon), to: toLocal(now) };
    },
  },
  {
    label: "Last 7 Days",
    getValue: (): DateRange => {
      const now = new Date();
      const ago = new Date(now);
      ago.setDate(now.getDate() - 6);
      return { from: toLocal(ago), to: toLocal(now) };
    },
  },
  {
    label: "This Month",
    getValue: (): DateRange => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: toLocal(start), to: toLocal(now) };
    },
  },
  {
    label: "Last Month",
    getValue: (): DateRange => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { from: toLocal(start), to: toLocal(end) };
    },
  },
  {
    label: "This Quarter",
    getValue: (): DateRange => {
      const now = new Date();
      const q = Math.floor(now.getMonth() / 3);
      const start = new Date(now.getFullYear(), q * 3, 1);
      return { from: toLocal(start), to: toLocal(now) };
    },
  },
  {
    label: "This Year",
    getValue: (): DateRange => {
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1);
      return { from: toLocal(start), to: toLocal(now) };
    },
  },
];

function toLocal(d: Date): string {
  return d.toLocaleDateString("en-CA"); // "YYYY-MM-DD"
}

function formatDisplay(from: string, to: string): string {
  if (!from && !to) return "Select date range";
  const fmt = (s: string) =>
    new Date(s + "T00:00:00").toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  if (from === to) return fmt(from);
  return `${fmt(from)} – ${fmt(to)}`;
}

interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
}

export function DateRangePicker({
  value,
  onChange,
  className = "",
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [localFrom, setLocalFrom] = useState(value.from);
  const [localTo, setLocalTo] = useState(value.to);
  const ref = useRef<HTMLDivElement>(null);

  // Sync local state when value changes externally
  useEffect(() => {
    setLocalFrom(value.from);
    setLocalTo(value.to);
  }, [value.from, value.to]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  function applyCustom() {
    if (localFrom && localTo) {
      const from = localFrom <= localTo ? localFrom : localTo;
      const to = localFrom <= localTo ? localTo : localFrom;
      onChange({ from, to });
      setOpen(false);
    }
  }

  function applyPreset(preset: (typeof PRESETS)[0]) {
    const range = preset.getValue();
    onChange(range);
    setLocalFrom(range.from);
    setLocalTo(range.to);
    setOpen(false);
  }

  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 hover:border-indigo-300 hover:bg-white transition-all focus:outline-none focus:ring-2 focus:ring-indigo-100 whitespace-nowrap"
      >
        <Calendar size={14} className="text-slate-400 shrink-0" />
        <span>{formatDisplay(value.from, value.to)}</span>
        <ChevronDown
          size={13}
          className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute top-full mt-2 right-0 z-50 bg-white border border-slate-200 rounded-2xl shadow-xl w-80 p-4 animate-fade-in">
          {/* Presets */}
          <div className="grid grid-cols-2 gap-1.5 mb-4">
            {PRESETS.map((preset) => {
              const pv = preset.getValue();
              const active = value.from === pv.from && value.to === pv.to;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all text-left ${active ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-100"}`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Divider */}
          <div className="border-t border-slate-100 my-3" />

          {/* Custom range */}
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
            Custom Range
          </p>
          <div className="flex flex-col gap-2">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">From</label>
              <input
                type="date"
                value={localFrom}
                max={localTo || undefined}
                onChange={(e) => setLocalFrom(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">To</label>
              <input
                type="date"
                value={localTo}
                min={localFrom || undefined}
                onChange={(e) => setLocalTo(e.target.value)}
                className="w-full h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
            <button
              type="button"
              onClick={applyCustom}
              disabled={!localFrom || !localTo}
              className="mt-1 h-9 w-full rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Apply Range
            </button>
          </div>

          {/* Clear */}
          {(value.from || value.to) && (
            <button
              type="button"
              onClick={() => {
                onChange({ from: "", to: "" });
                setOpen(false);
              }}
              className="mt-2 w-full flex items-center justify-center gap-1.5 text-xs text-slate-400 hover:text-red-500 transition-colors"
            >
              <X size={12} /> Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Helper: get default "This Month" range */
export function getDefaultRange(): DateRange {
  return PRESETS.find((p) => p.label === "This Month")!.getValue();
}

/** Helper: filter any array by a date field against a DateRange */
export function filterByDateRange<T>(
  items: T[],
  getDate: (item: T) => string | Date | null | undefined,
  range: DateRange,
): T[] {
  if (!range.from && !range.to) return items;
  const from = range.from ? new Date(range.from + "T00:00:00") : null;
  const to = range.to ? new Date(range.to + "T23:59:59") : null;
  return items.filter((item) => {
    const raw = getDate(item);
    if (!raw) return false;
    const d = typeof raw === "string" ? new Date(raw) : raw;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  });
}
