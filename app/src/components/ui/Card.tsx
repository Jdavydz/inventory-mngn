import React from "react";
import { cn } from "../../utils/helpers";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  padding?: "none" | "sm" | "md" | "lg";
  hover?: boolean;
  onClick?: () => void;
}

const paddingClasses = { none: "", sm: "p-4", md: "p-5", lg: "p-6" };

export function Card({
  children,
  className,
  padding = "md",
  hover,
  onClick,
}: CardProps) {
  return (
    <div
      className={cn(
        "bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_12px_rgba(15,55,50,0.035)]",
        paddingClasses[padding],
        hover &&
          "transition-shadow duration-200 hover:shadow-md cursor-pointer",
        className,
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string | number;
  change?: number;
  icon: React.ReactNode;
  iconBg?: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function StatCard({
  title,
  value,
  change,
  icon,
  iconBg = "bg-indigo-50",
  subtitle,
  action,
}: StatCardProps) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
            iconBg,
          )}
        >
          {icon}
        </div>
        {action}
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900 leading-tight">
          {value}
        </p>
        <p className="text-sm text-slate-500 mt-0.5">{title}</p>
      </div>
      <div className="flex items-center gap-2">
        {change !== undefined && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded-full",
              change >= 0
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-600",
            )}
          >
            {change >= 0 ? "↑" : "↓"} {Math.abs(change)}%
          </span>
        )}
        {subtitle && <span className="text-xs text-slate-500">{subtitle}</span>}
      </div>
    </Card>
  );
}
