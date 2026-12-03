import { cn } from "cn";
import Link from "next/link";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import type { WorkQuickLink } from "../../work-quick-links";

interface WorkQuickLinksProps {
  links: readonly WorkQuickLink[];
  /** Nhãn mở đầu dòng; mặc định "Mở nhanh:". */
  lead?: string;
  className?: string;
}

/** Dòng "Mở nhanh:" kín đáo — vài danh sách thường dùng, đã lọc theo quyền. */
export function WorkQuickLinks({
  links,
  lead = L.quickLinks.label,
  className,
}: WorkQuickLinksProps) {
  if (links.length === 0) return null;
  return (
    <nav
      aria-label={L.quickLinks.label}
      className={cn(
        "text-ink-tertiary flex flex-wrap items-center gap-x-3 gap-y-1 text-xs",
        className,
      )}
    >
      <span>{lead}</span>
      {links.map((link) => (
        <Link
          key={link.key}
          href={link.href}
          className="text-ink-secondary hover:text-ink-primary focus-visible:ring-border-strong rounded-[var(--r-sm)] underline-offset-2 outline-none hover:underline focus-visible:ring-2"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
