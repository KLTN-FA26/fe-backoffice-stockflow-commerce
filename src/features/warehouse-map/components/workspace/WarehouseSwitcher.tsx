"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronsUpDown } from "lucide-react";
import { cn } from "cn";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";
import { canEnterWarehouse, useAssignedWarehouses } from "@/lib/auth";

import {
  samePrefix,
  switchWarehouseHref,
  useWorkspaceWarehouses,
} from "@/features/warehouse-map/workspace";

import { ITEM_IDLE } from "@/components/backoffice/SidebarNavParts";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { usePanelWarehouse } from "./use-panel-warehouse";
import { WORKSPACE_PAGES } from "./workspace-pages";

const W = UI_LABELS.warehouseMap.workspace;

/**
 * Dòng tiêu đề panel tab "Kho" (`NavGroup.panelTitle`, cạnh nút quay lại): `Kho Bình Dương  BDG ⇅` — bấm xổ danh sách
 * kho để sang kho khác ngay tại trang hiện tại (ở Danh mục kho / Sức chứa kho → bản đồ của kho được chọn). Chưa có kho
 * → chữ "Kho". Kho theo `usePanelWarehouse`.
 */
export function WarehouseSwitcher() {
  const { pathname, prefix, name } = usePanelWarehouse();
  const { warehouses } = useWorkspaceWarehouses();
  const assigned = useAssignedWarehouses();
  // Chọn kho chỉ đổi URL, sidebar không unmount → tự đóng danh sách
  const [open, setOpen] = useState(false);
  if (!prefix) return <span className="truncate text-sm font-semibold">{W.navGroup}</span>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* Tên + prefix chỉ để đọc; chỉ nút ⇅ mở danh sách kho */}
      <span
        title={`${W.current}: ${prefix}`}
        className="text-ink-primary flex min-w-0 flex-1 items-center gap-1.5 px-2 text-sm"
      >
        <span className="min-w-0 flex-1 truncate font-semibold">{name ?? prefix}</span>
        <span className="text-ink-tertiary shrink-0 font-[family-name:var(--font-mono)] text-xs">
          {prefix}
        </span>
      </span>
      <PopoverTrigger
        aria-label={`${W.change}: ${prefix}`}
        className={cn(
          ITEM_IDLE,
          "focus-visible:ring-border-strong flex size-7 shrink-0 items-center justify-center rounded-[var(--r-md)] transition-colors duration-150 outline-none focus-visible:ring-2",
        )}
      >
        <ChevronsUpDown className="text-ink-tertiary size-3.5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-1">
        <p className="text-ink-tertiary px-2 py-1 text-[0.6875rem]">{W.change}</p>
        <ul className="max-h-72 overflow-y-auto">
          {(warehouses ?? []).map((warehouse) => {
            const active = samePrefix(warehouse.prefix, prefix);
            return (
              <li key={warehouse.id}>
                <Link
                  href={switchWarehouseHref(pathname, warehouse.prefix, WORKSPACE_PAGES)}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="hover:bg-bg-muted aria-[current=page]:bg-bg-muted text-ink-primary flex items-center gap-2 rounded-(--r-sm) px-2 py-1.5 text-sm"
                >
                  <span className="w-12 shrink-0 font-[family-name:var(--font-mono)] text-xs font-semibold">
                    {warehouse.prefix}
                  </span>
                  <span className="truncate">{warehouse.name}</span>
                  {/* Vẫn mở được (bản đồ không giới hạn theo kho được gán — 06); màn vận hành sẽ báo */}
                  {!canEnterWarehouse(assigned, warehouse.prefix) && (
                    <Badge variant="outline" className="ml-auto shrink-0">
                      {W.notAssignedBadge}
                    </Badge>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href={ADMIN_ROUTES.warehouses.list}
          onClick={() => setOpen(false)}
          className="text-ink-secondary hover:bg-bg-muted border-border-default mt-1 block rounded-(--r-sm) border-t px-2 py-1.5 text-xs"
        >
          {W.backToChooser}
        </Link>
      </PopoverContent>
    </Popover>
  );
}
