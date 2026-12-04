"use client";

import { useState } from "react";
import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { UI_LABELS } from "@/constants";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

import { ITEM_ACTIVE, ITEM_IDLE, NAV_ROW as ROW, WarnBadge } from "./SidebarNavParts";

import type { NavGroup, NavItem } from "./BackofficeShell";

interface SidebarNavProps {
  /**
   * Menu đã tính theo hồ sơ công việc và quyền (`resolveNav`): chỉ còn mục người dùng thấy được — cùng danh sách với
   * tìm nhanh trang và breadcrumb, nên không lọc lại ở đây.
   */
  groups: readonly NavGroup[];
  /** href của menu đang mở (khớp dài nhất với pathname). */
  activeHref: string | undefined;
  warningCounts: Record<string, number>;
}

// Đổi màn cha ↔ con: trượt + mờ nhẹ 150ms (Mode A), tắt khi giảm chuyển động
const PANEL_IN =
  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150 motion-safe:slide-in-from-right-2";

/**
 * Menu sidebar kiểu Vercel (drill-down): màn gốc là các item cha; bấm một item cha thì danh sách
 * được thay bằng các item con của nó, đầu có nút quay lại màn gốc. Đang ở trang thuộc nhóm nào thì
 * mở sẵn màn con của nhóm đó. Nhóm chỉ có một item thấy được → item đó là link thẳng ở màn gốc.
 * Sidebar thu nhỏ thì ẩn hẳn (offcanvas) — không có bản cột icon.
 */
export function SidebarNav({ groups, activeHref, warningCounts }: SidebarNavProps) {
  const visible = groups.filter((group) => group.items.length > 0);
  const activeGroup = visible.find(
    (g) => g.items.length > 1 && g.items.some((i) => i.href === activeHref),
  )?.title;

  // Chuyển sang trang thuộc nhóm khác → mở màn con của nhóm đó; còn lại do người dùng bấm
  const [panel, setPanel] = useState(activeGroup);
  const [lastActive, setLastActive] = useState(activeGroup);
  if (activeGroup !== lastActive) {
    setLastActive(activeGroup);
    setPanel(activeGroup);
  }

  const current = visible.find((g) => g.title === panel && g.items.length > 1);
  const warnOf = (items: readonly NavItem[]) =>
    items.reduce((n, i) => n + (warningCounts[i.href] ?? 0), 0);

  return (
    <SidebarGroup className="p-0">
      <SidebarGroupContent>
        {current ? (
          <SidebarMenu key={current.title} className={cn("gap-0.5", PANEL_IN)}>
            {/* Tên item cha chính là nút quay lại màn gốc; có `panelTitle` thì nút chỉ còn mũi tên, phần tên do nhóm vẽ */}
            <SidebarMenuItem className="mb-1 flex items-center gap-1">
              <SidebarMenuButton
                type="button"
                onClick={() => setPanel(undefined)}
                aria-label={`${UI_LABELS.shell.navBack} ${current.title}`}
                className={cn(
                  ROW,
                  "text-ink-primary hover:bg-bg-muted font-semibold",
                  current.panelTitle && "w-9 shrink-0 justify-center px-0",
                )}
              >
                <ChevronLeft className="text-ink-tertiary size-3.5 shrink-0" />
                {!current.panelTitle && <span className="truncate">{current.title}</span>}
              </SidebarMenuButton>
              {current.panelTitle && <current.panelTitle />}
            </SidebarMenuItem>
            {current.panel ? (
              <current.panel />
            ) : (
              current.items.map((item) => (
                <NavLinkItem
                  key={item.id}
                  item={item}
                  active={item.href === activeHref}
                  warnCount={warningCounts[item.href] ?? 0}
                />
              ))
            )}
          </SidebarMenu>
        ) : (
          <SidebarMenu key="root" className={cn("gap-0.5", panel === undefined && PANEL_IN)}>
            {visible.map((group) => {
              const [single] = group.items;
              if (group.items.length === 1 && single) {
                return (
                  <NavLinkItem
                    key={group.title}
                    item={single}
                    active={single.href === activeHref}
                    warnCount={warningCounts[single.href] ?? 0}
                  />
                );
              }
              const row = (
                <>
                  <group.icon className="size-3.5 shrink-0" />
                  <span className="flex-1 truncate">{group.title}</span>
                  <WarnBadge count={warnOf(group.items)} />
                  <ChevronRight className="text-ink-tertiary size-3.5 shrink-0" />
                </>
              );
              const rowClass = cn(ROW, group.title === activeGroup ? ITEM_ACTIVE : ITEM_IDLE);
              return (
                <SidebarMenuItem key={group.title}>
                  {group.href && group.title !== activeGroup ? (
                    // Nhóm có trang vào thẳng (vd "Kho" → Danh mục kho): đi tới trang đó, màn con của nhóm
                    // tự mở theo trang đang đứng. Đang ở trong nhóm rồi thì chỉ mở màn con — không tải lại trang
                    <SidebarMenuButton asChild className={rowClass}>
                      <Link href={group.href} onClick={() => setPanel(group.title)}>
                        {row}
                      </Link>
                    </SidebarMenuButton>
                  ) : (
                    <SidebarMenuButton
                      type="button"
                      onClick={() => setPanel(group.title)}
                      className={rowClass}
                    >
                      {row}
                    </SidebarMenuButton>
                  )}
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        )}
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function NavLinkItem({
  item,
  active,
  warnCount,
}: {
  item: NavItem;
  active: boolean;
  warnCount: number;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={active}
        className={cn(ROW, active ? ITEM_ACTIVE : ITEM_IDLE)}
      >
        <Link href={item.href}>
          <item.icon className="size-3.5 shrink-0" />
          <span className="flex-1 truncate">{item.label}</span>
          <WarnBadge count={warnCount} />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
