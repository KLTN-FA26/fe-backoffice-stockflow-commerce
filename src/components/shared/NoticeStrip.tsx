import { Notice } from "./Notice";

import type { ComponentProps, ReactNode } from "react";

/**
 * A `Notice` of one line with its way on at the right (Atlassian section message: a warning always has a next step). Long
 * text takes the row and the way on drops under it.
 */
export function NoticeStrip({
  tone,
  live,
  action,
  children,
}: Pick<ComponentProps<typeof Notice>, "tone" | "live"> & {
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Notice tone={tone} live={live} className="items-center text-sm [&>div]:flex-1">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">{children}</div>
        {action}
      </div>
    </Notice>
  );
}

/** The strip's ways on, side by side. */
export function NoticeStripActions({ children }: { children: ReactNode }) {
  return <span className="flex shrink-0 flex-wrap items-center gap-2">{children}</span>;
}
