"use client";

import { cn } from "cn";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

import { ITEM_ACTIVE, ITEM_IDLE, NAV_ROW as ROW, NavLabel, WarnBadge } from "./SidebarNavParts";

import type { NavGroup, NavItem } from "./BackofficeShell";
import type { NavRow } from "./nav-sections";

export interface NavRowProps {
  activeHref: string | undefined;
  warningCounts: Record<string, number>;
}

/** Items that need attention across the pages of a row (or of a whole group). */
export const warnOf = (items: readonly NavItem[], counts: Record<string, number>) =>
  items.reduce((n, item) => n + (counts[item.href] ?? 0), 0);

/** Parent entry of the drill-down menu: opens the list (or the panel) of its group. */
export function NavParentItem({
  group,
  active,
  warnCount,
  onOpen,
}: {
  group: NavGroup;
  active: boolean;
  warnCount: number;
  onOpen: () => void;
}) {
  const row = (
    <>
      <group.icon className="size-3.5 shrink-0" />
      <NavLabel>{group.title}</NavLabel>
      <WarnBadge count={warnCount} />
      <ChevronRight className="text-ink-tertiary size-3.5 shrink-0" />
    </>
  );
  const className = cn(ROW, active ? ITEM_ACTIVE : ITEM_IDLE);
  return (
    <SidebarMenuItem>
      {group.href && !active ? (
        // Nhóm có trang vào thẳng (vd "Kho" → Danh mục kho): đi tới trang đó, màn con của nhóm
        // tự mở theo trang đang đứng. Đang ở trong nhóm rồi thì chỉ mở màn con — không tải lại trang
        <SidebarMenuButton asChild className={className}>
          <Link href={group.href} onClick={onOpen}>
            {row}
          </Link>
        </SidebarMenuButton>
      ) : (
        <SidebarMenuButton type="button" onClick={onOpen} className={className}>
          {row}
        </SidebarMenuButton>
      )}
    </SidebarMenuItem>
  );
}

/** One link of the menu: a page, or a section whose row stays lit on every page in it. */
export function NavLinkItem({
  row,
  className,
  activeHref,
  warningCounts,
}: NavRowProps & { row: NavRow; className: string }) {
  const active = row.pages.some((page) => page.href === activeHref);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={active}
        className={cn(className, active ? ITEM_ACTIVE : ITEM_IDLE)}
      >
        <Link
          href={row.href}
          aria-current={active ? (row.href === activeHref ? "page" : "true") : undefined}
        >
          <row.icon className="size-3.5 shrink-0" />
          <NavLabel>{row.label}</NavLabel>
          <WarnBadge count={warnOf(row.pages, warningCounts)} />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
