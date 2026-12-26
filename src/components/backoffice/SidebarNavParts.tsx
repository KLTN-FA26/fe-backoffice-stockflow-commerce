import { UI_LABELS } from "@/constants";

import type { ReactNode } from "react";

/** Một dòng menu sidebar (cao 36px, tên dài thì hai dòng, chữ 14px, icon 14px) — dùng chung cho menu và panel riêng của nhóm. */
export const NAV_ROW =
  "h-auto min-h-9 gap-2.5 rounded-[var(--r-md)] px-3 py-1.5 text-sm transition-colors duration-150 [&>svg]:size-3.5";

/** Row of the flat menu of a work profile: every row is on screen at once, so it is a little lower than the drill-down one. */
export const NAV_ROW_FLAT =
  "h-auto min-h-8 gap-2.5 rounded-[var(--r-md)] px-3 py-1 text-sm transition-colors duration-150 [&>svg]:size-3.5";

/** Heading over a group of rows in the flat menu. */
export function NavHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-ink-tertiary px-3 pt-3 pb-1 text-xs font-medium">
      {children}
    </p>
  );
}

/** Tên mục menu: dài quá một dòng thì xuống dòng thứ hai, không cắt chữ. */
export function NavLabel({ children }: { children: ReactNode }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2 whitespace-normal">{children}</span>
    </span>
  );
}
/** Class item menu: thường / đang mở (nền muted nhẹ như Vercel). */
export const ITEM_IDLE = "text-ink-primary hover:bg-bg-muted";
export const ITEM_ACTIVE =
  "bg-bg-muted text-ink-primary hover:bg-bg-muted data-active:bg-bg-muted data-active:text-ink-primary font-medium";

/** Số hội thoại cần xem cạnh mục chat của menu (và nhóm chứa nó): số để nhìn, câu đủ nghĩa cho con trỏ và máy đọc màn hình. */
export function WarnBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  const meaning = UI_LABELS.shell.chatsToRead(count);
  return (
    <span
      title={meaning}
      className="bg-positive-ink text-ink-inverse flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 text-[0.5625rem] leading-none font-bold"
    >
      <span aria-hidden>{count}</span>
      <span className="sr-only">{meaning}</span>
    </span>
  );
}
