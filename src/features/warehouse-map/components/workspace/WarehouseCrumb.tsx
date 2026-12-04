"use client";

import { usePathname } from "next/navigation";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";

import {
  prefixFromPath,
  samePrefix,
  useWorkspaceWarehouses,
} from "@/features/warehouse-map/workspace";

import { matchWorkspacePage } from "./workspace-pages";

const W = UI_LABELS.warehouseMap.workspace;
const ROOT = ADMIN_ROUTES.warehouseMap.root;

/**
 * Đoạn breadcrumb "kho đang làm việc": `BD · Kho Bình Dương` — chỉ để đọc. Đổi kho ở đầu panel tab "Kho" trên sidebar
 * (`WarehouseSwitcher`), không ở header.
 */
export function WarehouseCrumb() {
  const pathname = usePathname();
  const prefix = prefixFromPath(pathname, ROOT) ?? "";
  const { warehouses } = useWorkspaceWarehouses();
  const current = warehouses?.find((w) => samePrefix(w.prefix, prefix));
  return (
    <span className="text-ink-primary flex min-w-0 items-center gap-1 px-1.5 font-medium">
      <span className="font-[family-name:var(--font-mono)]">{prefix.toUpperCase()}</span>
      {current && <span className="truncate">· {current.name}</span>}
    </span>
  );
}

/**
 * Phần breadcrumb sau "Kho" cho trang của một kho: `[kho] / <trang> / <id>`. Shell gọi qua
 * `NavItem.breadcrumbTail` với các đoạn URL sau `/admin/warehouse-map`. Trang tra theo `WORKSPACE_PAGES`; còn đoạn sau
 * (trang chi tiết) thì tên trang là link về trang list.
 */
export function warehouseBreadcrumbTail(
  rest: readonly string[],
  /** Nhãn thay id trong URL (vd id nhiệm vụ → LPN, trang chi tiết đăng ký qua `useBreadcrumbLabel`). */
  labelFor: (id: string) => string | undefined = () => undefined,
) {
  const [prefix = "", ...after] = rest;
  const page = matchWorkspacePage(after);
  const crumbs: { label: string; href?: string; render?: typeof WarehouseCrumb }[] = [
    { label: decodeURIComponent(prefix), render: WarehouseCrumb },
  ];
  if (!page) return [...crumbs, { label: W.pages.map }];
  const tail = after.slice(page.path.split("/").length);
  crumbs.push({
    label: page.label,
    href:
      tail.length > 0
        ? ADMIN_ROUTES.warehouseMap.page(decodeURIComponent(prefix), page.path)
        : undefined,
  });
  if (tail.length > 0) {
    // Id bản ghi là đoạn cuối (`putaway/trips/{id}` → id chuyến)
    const id = tail.at(-1) ?? "";
    crumbs.push({ label: labelFor(id) ?? decodeURIComponent(id) });
  }
  return crumbs;
}
