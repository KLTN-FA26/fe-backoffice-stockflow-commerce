import Link from "next/link";
import { cn } from "cn";

import { safeAdminHref } from "../selectors";

import type { ReactNode } from "react";

/**
 * Link tới màn back office theo `href` của BE. Chỉ thành link khi `href` bắt đầu bằng `/admin/` (`safeAdminHref`);
 * `null` hoặc đường dẫn lạ → chữ thường, không bấm được.
 */
export function AssistantLink({
  href,
  children,
  className,
}: {
  href: string | null | undefined;
  children: ReactNode;
  className?: string;
}) {
  const safe = safeAdminHref(href);
  if (!safe) return <span className={className}>{children}</span>;
  return (
    <Link
      href={safe}
      className={cn(
        "text-accent-text focus-visible:ring-border-strong rounded-(--r-sm) underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
    >
      {children}
    </Link>
  );
}
