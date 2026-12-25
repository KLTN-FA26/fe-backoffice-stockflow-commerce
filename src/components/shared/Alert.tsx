import { cn } from "cn";
import { AlertCircle, AlertTriangle, Info } from "lucide-react";
import type { ReactNode } from "react";

type AlertTone = "info" | "warning" | "danger";

interface AlertProps {
  tone: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

/** Màu tông chỉ ở icon, viền và nền nhạt; chữ dùng ink để đủ tương phản (design-tokens.md) — như `Notice`. */
const TONE_CONFIG: Record<AlertTone, { icon: typeof Info; iconClass: string; boxClass: string }> = {
  info: {
    icon: Info,
    iconClass: "text-info",
    boxClass:
      "bg-[color-mix(in_srgb,var(--info)_10%,transparent)] border-[color-mix(in_srgb,var(--info)_26%,transparent)]",
  },
  warning: {
    icon: AlertTriangle,
    iconClass: "text-warning",
    boxClass:
      "bg-[color-mix(in_srgb,var(--warning)_10%,transparent)] border-[color-mix(in_srgb,var(--warning)_26%,transparent)]",
  },
  danger: {
    icon: AlertCircle,
    iconClass: "text-danger",
    boxClass:
      "bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] border-[color-mix(in_srgb,var(--danger)_26%,transparent)]",
  },
};

export function Alert({ tone, title, children, className }: AlertProps) {
  const { icon: Icon, iconClass, boxClass } = TONE_CONFIG[tone];

  return (
    <div
      className={cn(
        "text-ink-primary flex gap-2.5 rounded-[var(--r-sm)] border px-3.5 py-2.5 text-[0.8125rem]",
        boxClass,
        className,
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconClass)} />
      <div>
        {title && <strong>{title}</strong>}
        {title && " "}
        {children}
      </div>
    </div>
  );
}
