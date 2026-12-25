"use client";

import { useId, useState } from "react";
import { cn } from "cn";
import { ChevronLeft } from "lucide-react";

import { UI_LABELS } from "@/constants";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

import { navRows } from "./nav-sections";
import { NavLinkItem, NavParentItem, warnOf } from "./SidebarNavItems";
import { NAV_ROW as ROW, NAV_ROW_FLAT, NavHeading } from "./SidebarNavParts";

import type { NavGroup } from "./BackofficeShell";
import type { NavRowProps } from "./SidebarNavItems";
import type { ReactNode } from "react";

interface SidebarNavProps {
  /**
   * Menu đã tính theo hồ sơ công việc và quyền (`resolveNav`): chỉ còn mục người dùng thấy được — cùng danh sách với
   * tìm nhanh trang và breadcrumb, nên không lọc lại ở đây.
   */
  groups: readonly NavGroup[];
  /** href của menu đang mở (khớp dài nhất với pathname). */
  activeHref: string | undefined;
  warningCounts: Record<string, number>;
  /**
   * Menu of a work profile: every row is on screen, under the heading of its group, so a page is one press away and nothing
   * is hidden behind a parent entry. Only a group with a panel of its own (the warehouse tab) still opens as a drawer.
   */
  flat?: boolean;
}

// Đổi màn cha ↔ con: trượt + mờ nhẹ 150ms (Mode A), tắt khi giảm chuyển động
const PANEL_IN =
  "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150 motion-safe:slide-in-from-right-2";

/**
 * Menu sidebar kiểu Vercel (drill-down): màn gốc là các item cha; bấm một item cha thì danh sách
 * được thay bằng các item con của nó, đầu có nút quay lại màn gốc. Đang ở trang thuộc nhóm nào thì
 * mở sẵn màn con của nhóm đó. Nhóm chỉ có một item thấy được → item đó là link thẳng ở màn gốc.
 * Sidebar thu nhỏ thì ẩn hẳn (offcanvas) — không có bản cột icon. Hồ sơ công việc dùng bản `flat`.
 */
export function SidebarNav({ groups, activeHref, warningCounts, flat = false }: SidebarNavProps) {
  const visible = groups.filter((group) => group.items.length > 0);
  const opensPanel = (group: NavGroup) => group.items.length > 1 && (!flat || !!group.panel);
  const activeGroup = visible.find(
    (group) => opensPanel(group) && group.items.some((item) => item.href === activeHref),
  )?.title;

  // Chuyển sang trang thuộc nhóm khác → mở màn con của nhóm đó; còn lại do người dùng bấm
  const [panel, setPanel] = useState(activeGroup);
  const [lastActive, setLastActive] = useState(activeGroup);
  if (activeGroup !== lastActive) {
    setLastActive(activeGroup);
    setPanel(activeGroup);
  }

  const current = visible.find((group) => group.title === panel && opensPanel(group));
  const rowProps = { activeHref, warningCounts };
  const parentRow = (group: NavGroup) => (
    <NavParentItem
      key={group.title}
      group={group}
      active={group.title === activeGroup}
      warnCount={warnOf(group.items, warningCounts)}
      onOpen={() => setPanel(group.title)}
    />
  );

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
              navRows(current.items).map((row) => (
                <NavLinkItem key={row.key} row={row} className={ROW} {...rowProps} />
              ))
            )}
          </SidebarMenu>
        ) : flat ? (
          <FlatNavGroups groups={visible} renderPanelGroup={parentRow} {...rowProps} />
        ) : (
          <SidebarMenu key="root" className={cn("gap-0.5", panel === undefined && PANEL_IN)}>
            {visible.map((group) =>
              opensPanel(group)
                ? parentRow(group)
                : navRows(group.items).map((row) => (
                    <NavLinkItem key={row.key} row={row} className={ROW} {...rowProps} />
                  )),
            )}
          </SidebarMenu>
        )}
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

/** All groups at once: a heading, then its rows. The first group (start of the day) needs no heading. */
function FlatNavGroups({
  groups,
  renderPanelGroup,
  ...rowProps
}: NavRowProps & {
  groups: readonly NavGroup[];
  renderPanelGroup: (group: NavGroup) => ReactNode;
}) {
  const baseId = useId();
  return groups.map((group, index) => {
    const headingId = `${baseId}-${index}`;
    // The panel's own entry already carries the group's name
    const titled = index > 0 && !group.panel;
    return (
      <div key={group.title}>
        {titled && <NavHeading id={headingId}>{group.title}</NavHeading>}
        <SidebarMenu
          aria-label={titled ? undefined : group.title}
          aria-labelledby={titled ? headingId : undefined}
          className={cn("gap-px", group.panel && "pt-4")}
        >
          {group.panel && group.items.length > 1
            ? renderPanelGroup(group)
            : navRows(group.items).map((row) => (
                <NavLinkItem key={row.key} row={row} className={NAV_ROW_FLAT} {...rowProps} />
              ))}
        </SidebarMenu>
      </div>
    );
  });
}
