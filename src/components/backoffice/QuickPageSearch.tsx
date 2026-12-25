"use client";

import { Command as CommandPrimitive } from "cmdk";
import { Search as SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Popover as PopoverPrimitive } from "radix-ui";
import { useEffect, useState } from "react";

import { UI_LABELS } from "@/constants";
import { NAV_ITEM_KEYWORDS } from "@/constants/labels-nav";

import { textIncludes } from "@/lib/text-match";

import type { NavGroup, NavItem } from "./BackofficeShell";

const LABELS = UI_LABELS.shell;

const KBD_CLASS =
  "border-border-default bg-bg-surface text-ink-secondary rounded-[var(--r-sm)] border px-1.5 py-px font-sans text-xs font-medium";

/** cmdk lọc theo nhãn trang + tên nhóm, bỏ dấu ("ton kho" khớp "Tồn kho"). */
function matchPage(_value: string, search: string, keywords?: string[]): number {
  return textIncludes(keywords?.join(" "), search) ? 1 : 0;
}

/** Where the page sits in the menu: its group, and the row that holds it when the page shares one. */
function placeOf(item: NavItem, group: NavGroup): string {
  const row = item.section?.label;
  return row && row !== item.label ? `${group.title} · ${row}` : group.title;
}

/** Đang gõ trong ô nhập → phím "F" là chữ, không phải phím tắt. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * Ô "Tìm nhanh" ở sidebar kiểu Vercel: bấm, phím F hoặc Ctrl/⌘+K mở khung tìm ngay tại chỗ
 * (đè lên ô, xổ xuống), liệt kê các trang trong menu người dùng thấy được — `groups` là menu đã tính theo hồ sơ công
 * việc (`resolveNav`), nên tên trang và tên nhóm giống hệt sidebar. Tên cũ của trang vẫn tìm ra trang (`NAV_ITEM_KEYWORDS`).
 */
export function QuickPageSearch({ groups }: { groups: readonly NavGroup[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const commandK = key === "k" && (event.metaKey || event.ctrlKey);
      const plainF =
        key === "f" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping(event.target);
      if (!commandK && !plainF) return;
      event.preventDefault();
      setOpen((value) => (commandK ? !value : true));
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={LABELS.globalSearch}
          className="border-border-default bg-bg-surface text-ink-tertiary hover:border-border-strong hover:text-ink-secondary focus-visible:border-brand focus-visible:ring-brand/20 flex h-9 w-full min-w-0 items-center gap-2 rounded-[var(--r-md)] border pr-1.5 pl-[11px] text-left text-[0.875rem] transition-colors outline-none focus-visible:ring-[3px]"
        >
          <SearchIcon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="flex-1 truncate">{LABELS.quickSearchHint}</span>
          <kbd className={KBD_CLASS}>{LABELS.quickSearchKey}</kbd>
        </button>
      </PopoverPrimitive.Trigger>

      <PopoverPrimitive.Portal>
        {/* Khung đè đúng lên ô tìm (offset âm = cao ô + viền) rồi xổ xuống, như Find của Vercel */}
        <PopoverPrimitive.Content
          side="bottom"
          align="start"
          sideOffset={-40}
          alignOffset={-4}
          aria-label={LABELS.quickSearchTitle}
          className="border-border-default bg-bg-surface data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-[0.98] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.98] z-(--z-dropdown) w-[min(480px,calc(100vw-1rem))] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-[var(--r-lg)] border shadow-[var(--sh-lg)] duration-150 ease-out outline-none motion-reduce:animate-none"
        >
          <CommandPrimitive filter={matchPage} loop>
            <div className="border-border-default flex h-12 items-center gap-3 border-b pr-2.5 pl-3.5">
              <SearchIcon className="text-ink-secondary size-4 shrink-0" aria-hidden="true" />
              <CommandPrimitive.Input
                autoFocus
                placeholder={LABELS.quickSearchPlaceholder}
                className="text-ink-primary placeholder:text-ink-tertiary h-full min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none"
              />
              <button type="button" onClick={() => setOpen(false)} className={KBD_CLASS}>
                {LABELS.quickSearchClose}
              </button>
            </div>
            {/* cmdk đo chiều cao danh sách vào --cmdk-list-height → khung co giãn mượt khi gõ */}
            <CommandPrimitive.List className="h-(--cmdk-list-height) max-h-[min(420px,60vh)] scroll-py-1.5 overflow-y-auto overscroll-contain p-1.5 transition-[height] duration-150 ease-out motion-reduce:transition-none">
              <CommandPrimitive.Empty className="text-ink-tertiary py-8 text-center text-sm">
                {LABELS.quickSearchEmpty}
              </CommandPrimitive.Empty>
              {groups.flatMap((group) =>
                group.items.map((item) => (
                  <CommandPrimitive.Item
                    key={item.id}
                    value={item.href}
                    keywords={[
                      item.label,
                      item.section?.label ?? "",
                      group.title,
                      ...(NAV_ITEM_KEYWORDS[item.id] ?? []),
                    ]}
                    onSelect={() => go(item.href)}
                    className="data-[selected=true]:bg-bg-muted flex cursor-pointer items-center gap-3 rounded-[var(--r-md)] px-2.5 py-2 transition-colors duration-100 select-none"
                  >
                    <item.icon className="text-ink-secondary size-4 shrink-0" aria-hidden="true" />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-ink-primary truncate text-sm font-medium">
                        {item.label}
                      </span>
                      <span className="text-ink-tertiary truncate text-[0.8125rem]">
                        {placeOf(item, group)}
                      </span>
                    </span>
                  </CommandPrimitive.Item>
                )),
              )}
            </CommandPrimitive.List>
          </CommandPrimitive>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
