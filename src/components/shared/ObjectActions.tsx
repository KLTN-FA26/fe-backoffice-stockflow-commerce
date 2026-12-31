"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "cn";
import { ChevronDown, LoaderCircle, MoreHorizontal } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Hàng thao tác của header đối tượng (backoffice-erp-ui B10), kiểu "Gỡ xuất bản [⋯]": MỘT nút chính nền đậm có icon đúng
 * nội dung, mọi việc khác trong menu "⋯" — việc huỷ / xoá chữ đỏ, việc thường (sửa, xuất…) chữ thường. Không chứa nghiệp vụ.
 * Mọi nút của hàng cao `--action-h` như nút thường ở đầu trang, dù đứng một mình hay dính nút "▾".
 *
 * Thao tác nào cũng có thể tự giữ dialog của nó (đặt cạnh nút trong cùng component). Menu vì vậy luôn được dựng (chỉ ẩn khi
 * đóng — `forceMount`), nên bấm một mục rồi menu đóng thì dialog của mục đó vẫn còn. `ActionTrigger` tự đổi dáng theo chỗ
 * đặt (nút chính hay mục menu) qua context, nên component thao tác chỉ cần dùng `ActionTrigger` thay cho `Button`.
 *
 * `split` (owner 04/12/2026): chỗ nào có nhiều nút thao tác đứng cạnh nhau thì chỉ MỘT nút chính + nút mũi tên (▾) dính liền
 * mở danh sách thao tác phụ (kiểu "develop ▾" của GitHub) — thay cho nút "⋯" rời. Việc huỷ / xoá chữ đỏ ở cuối danh sách (đặt
 * `danger` trên `ActionTrigger`). Không có nút chính thì vẫn là nút "⋯" như thường.
 */

type Slot =
  | { kind: "primary"; split?: boolean; quiet?: boolean; header?: boolean }
  | { kind: "menu"; close: () => void; onRunning: (change: 1 | -1) => void };
const SlotContext = createContext<Slot>({ kind: "primary" });

/** Height and corners of a button in an object's header; for a header whose buttons stand side by side without a menu. */
export const OBJECT_ACTION_CLASS = "h-(--action-h) rounded-(--action-radius)";

export function ObjectActions({
  primary,
  menuLabel,
  hasMenu,
  split = false,
  fullWidth = false,
  quiet = false,
  busy = false,
  children,
}: {
  /** Nút chính (thường là một `ActionTrigger`, hoặc component thao tác dùng nó). */
  primary?: ReactNode;
  /** Tên truy cập của nút "⋯", vd "Thao tác khác với đơn hàng". */
  menuLabel: string;
  /** Có mục nào trong menu — không có thì không hiện nút "⋯". */
  hasMenu: boolean;
  /** Các mục của menu "⋯" / "▾". */
  children?: ReactNode;
  /**
   * Nút split (`SplitActions`): nút "▾" dính liền nút chính (cùng một khối, như "develop ▾" của GitHub) thay cho nút "⋯"
   * rời (xem trên). Cần có `primary` và mục trong menu, không thì như thường.
   */
  split?: boolean;
  /** Dàn hết bề rộng khung chứa (cột thao tác hẹp): nút chính giãn, nút ▾ giữ cỡ. */
  fullWidth?: boolean;
  /** Nút viền thay nút nền đậm — nhóm thao tác phụ của trang đã có nút chính ở chỗ khác (mỗi trang một nút nền đậm). */
  quiet?: boolean;
  /**
   * Một mục của menu đang chạy (tải PDF…): menu đã đóng, nên nút mở nó quay vòng thay cho mục đó. Mục tự báo `loading`
   * thì không cần truyền.
   */
  busy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(0);
  const onRunning = useCallback((change: 1 | -1) => setRunning((count) => count + change), []);
  const working = busy || running > 0;
  const joined = split && !!primary && hasMenu;
  const MenuIcon = working ? LoaderCircle : joined ? ChevronDown : MoreHorizontal;
  const menuIconClass = cn("size-4", working && "animate-spin");
  return (
    <div
      className={cn(
        "flex items-center",
        joined ? "gap-px" : "gap-2",
        fullWidth ? "w-full" : "shrink-0",
      )}
    >
      {primary && (
        <SlotContext.Provider value={{ kind: "primary", split: joined, quiet, header: true }}>
          {primary}
        </SlotContext.Provider>
      )}
      {hasMenu && (
        <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
          <PopoverPrimitive.Trigger asChild>
            {joined ? (
              <Button
                type="button"
                variant={quiet ? "outline" : "default"}
                size="icon-sm"
                aria-label={menuLabel}
                aria-busy={working || undefined}
                className="h-(--action-h) w-8 shrink-0 rounded-l-none rounded-r-(--action-radius)"
              >
                <MenuIcon className={menuIconClass} aria-hidden />
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={menuLabel}
                aria-busy={working || undefined}
                className="size-(--action-h) rounded-(--action-radius)"
              >
                <MenuIcon className={menuIconClass} aria-hidden />
              </Button>
            )}
          </PopoverPrimitive.Trigger>
          <PopoverPrimitive.Portal forceMount>
            <PopoverPrimitive.Content
              forceMount
              align="end"
              sideOffset={4}
              aria-label={menuLabel}
              // Đóng thì ẩn hẳn (thuộc tính `hidden`, không chỉ CSS) — không ai thấy / chạm được mục ẩn, kể cả screen reader
              hidden={!open}
              className="bg-popover text-popover-foreground ring-foreground/10 z-50 flex w-max max-w-80 min-w-60 flex-col gap-0.5 rounded-lg p-1 text-sm shadow-md ring-1 outline-hidden"
            >
              <SlotContext.Provider
                value={{ kind: "menu", close: () => setOpen(false), onRunning }}
              >
                {children}
              </SlotContext.Provider>
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
      )}
    </div>
  );
}

const MENU_ITEM =
  "text-ink-primary hover:bg-bg-muted w-full justify-start gap-2 font-normal focus-visible:bg-bg-muted";
const MENU_DANGER = "text-danger hover:bg-danger/10 hover:text-danger";

/**
 * Một thao tác: ngoài menu là nút chính nền đậm, trong menu "⋯" là mục chữ (đỏ khi `danger`). `href` → link; còn lại
 * `onClick` (bấm trong menu thì đóng menu trước).
 */
export function ActionTrigger({
  icon: Icon,
  label,
  onClick,
  href,
  newTab = false,
  disabled,
  danger = false,
  loading = false,
  title,
  hint,
  describedBy,
  quiet: outlined = false,
}: {
  icon: LucideIcon;
  label: ReactNode;
  onClick?: () => void;
  href?: string;
  /** `href` mở ở tab mới (trang in / xem tài liệu). */
  newTab?: boolean;
  disabled?: boolean;
  /** Việc phá huỷ (huỷ, xoá, từ chối, đóng…). */
  danger?: boolean;
  loading?: boolean;
  title?: string;
  /** Dòng phụ dưới nhãn của mục trong menu — lý do thao tác đang tắt (nút tắt không hiện được `title`). */
  hint?: string;
  /** Id của dòng nói lý do trên trang (nút tắt không hiện được `title` với trình đọc màn hình). */
  describedBy?: string;
  /** Nút viền khi đứng một mình trong một khối phụ của trang (trong `ObjectActions` thì `quiet` của hàng quyết định). */
  quiet?: boolean;
}) {
  const slot = useContext(SlotContext);
  const inMenu = slot.kind === "menu";
  const onRunning = inMenu ? slot.onRunning : undefined;
  useEffect(() => {
    if (!loading || !onRunning) return;
    onRunning(1);
    return () => onRunning(-1);
  }, [loading, onRunning]);
  const joined = slot.kind === "primary" && slot.split === true;
  const inHeader = slot.kind === "primary" && slot.header === true;
  const icon = loading ? (
    <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
  ) : (
    <Icon className={cn("size-3.5", inMenu && !danger && "text-ink-tertiary")} aria-hidden />
  );
  const className = inMenu
    ? cn(MENU_ITEM, hint && "h-auto items-start py-1.5", danger && MENU_DANGER)
    : cn("gap-1.5", inHeader && OBJECT_ACTION_CLASS, joined && "min-w-0 flex-1 rounded-r-none");
  const quiet = slot.kind === "primary" && (outlined || slot.quiet === true);
  const variant = inMenu ? ("ghost" as const) : quiet ? ("outline" as const) : ("default" as const);
  const text =
    inMenu && hint ? (
      <span className="flex min-w-0 flex-col items-start">
        {label}
        <span className="text-ink-tertiary text-left text-xs whitespace-normal">{hint}</span>
      </span>
    ) : (
      label
    );
  if (href && !disabled)
    return (
      <Button asChild size="sm" variant={variant} className={className} title={title}>
        <Link
          href={href}
          onClick={() => inMenu && slot.close()}
          {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {icon}
          {text}
        </Link>
      </Button>
    );
  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      className={className}
      disabled={disabled || loading}
      title={title}
      aria-describedby={describedBy}
      onClick={() => {
        if (inMenu) slot.close();
        onClick?.();
      }}
    >
      {icon}
      {text}
    </Button>
  );
}
