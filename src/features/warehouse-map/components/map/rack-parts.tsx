"use client";

import { useId } from "react";
import { cn } from "cn";

/** Cột đứng kệ thép: thân xám, mép đậm, lỗ đục cách đều (SVG pattern — không gradient). */
export function Upright({ className }: { className: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn("absolute top-0 z-0 h-full w-3.5", className)}>
      <defs>
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
          <rect width="14" height="14" className="fill-ink-tertiary" />
          <rect x="5" y="3.5" width="4" height="7" rx="1" className="fill-bg-subtle" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
      <rect width="1.5" height="100%" className="fill-ink-secondary" />
      <rect x="12.5" width="1.5" height="100%" className="fill-ink-secondary" />
    </svg>
  );
}

/** Thanh dầm chắn dưới tầng, hai đầu có bản mã bắt vào cột. */
export function Beam({ className = "mt-3" }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative z-10 h-4", className)}>
      <div className="bg-ink-secondary border-ink-tertiary absolute inset-x-0 top-1 h-2.5 rounded-[1px] border-t-2" />
      <div className="bg-ink-primary absolute top-0 left-0 h-4 w-3.5 rounded-[2px]" />
      <div className="bg-ink-primary absolute top-0 right-0 h-4 w-3.5 rounded-[2px]" />
    </div>
  );
}
