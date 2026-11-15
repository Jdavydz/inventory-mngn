import { useState, useRef, useEffect } from "react";
import { ChevronDown, X, Check } from "lucide-react";
import { cn } from "../../utils/helpers";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
}

interface ComboboxProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  className?: string;
  allowClear?: boolean;
  emptyMessage?: string;
}

export function Combobox({
  label,
  value,
  onChange,
  options,
  placeholder = "Search…",
  required,
  disabled,
  error,
  className,
  allowClear = true,
  emptyMessage = "No options found",
}: ComboboxProps) {
  const selectedOption = options.find((o) => o.value === value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close on outside click
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const filtered = query.trim()
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(query.toLowerCase()) ||
          (o.description ?? "").toLowerCase().includes(query.toLowerCase()),
      )
    : options;

  function select(opt: ComboboxOption) {
    onChange(opt.value);
    setOpen(false);
    setQuery("");
  }

  function clear(e: React.MouseEvent) {
    e.stopPropagation();
    onChange("");
    setQuery("");
    setOpen(false);
  }

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    setQuery(e.target.value);
    if (!open) setOpen(true);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
    if (e.key === "Enter" && filtered.length === 1) {
      select(filtered[0]);
    }
  }

  const inputId = label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div
      className={cn("flex flex-col gap-1.5 relative", className)}
      ref={containerRef}
    >
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}

      {/* Trigger / Input */}
      <div
        className={cn(
          "flex items-center w-full h-10 rounded-xl border bg-white px-3.5 gap-2 cursor-text",
          "transition-all duration-150",
          open
            ? "border-primary-600 ring-3 ring-primary-100"
            : "border-slate-200",
          error && "border-red-400",
          disabled &&
            "bg-slate-50 opacity-60 cursor-not-allowed pointer-events-none",
        )}
        onClick={() => {
          if (disabled) return;
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
      >
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          value={open ? query : (selectedOption?.label ?? "")}
          onChange={onInputChange}
          onFocus={() => {
            setOpen(true);
            setQuery("");
          }}
          onKeyDown={onKeyDown}
          placeholder={open ? placeholder : selectedOption ? "" : placeholder}
          readOnly={!open}
          disabled={disabled}
          className="flex-1 min-w-0 text-sm text-slate-900 bg-transparent outline-none placeholder:text-slate-400"
        />

        <div className="flex items-center gap-0.5 shrink-0">
          {allowClear && value && !disabled && (
            <button
              type="button"
              onMouseDown={clear}
              className="p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              tabIndex={-1}
            >
              <X size={13} />
            </button>
          )}
          <ChevronDown
            size={15}
            className={cn(
              "text-slate-400 transition-transform duration-150",
              open && "rotate-180",
            )}
          />
        </div>
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
          <ul className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-4 py-2.5 text-sm text-slate-400 text-center">
                {emptyMessage}
              </li>
            ) : (
              filtered.map((opt) => (
                <li
                  key={opt.value}
                  onMouseDown={() => select(opt)}
                  className={cn(
                    "flex items-center justify-between px-4 py-2 text-sm cursor-pointer hover:bg-slate-50 transition",
                    opt.value === value && "bg-primary-50 text-primary-700",
                  )}
                >
                  <div>
                    <span className="font-medium">{opt.label}</span>
                    {opt.description && (
                      <span className="ml-2 text-xs text-slate-400">
                        {opt.description}
                      </span>
                    )}
                  </div>
                  {opt.value === value && (
                    <Check size={14} className="text-primary-600 shrink-0" />
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
