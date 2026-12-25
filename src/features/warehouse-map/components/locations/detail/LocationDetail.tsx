"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Box, History, Map as MapIcon, MapPinOff } from "lucide-react";

import {
  ADMIN_ROUTES,
  AREA_TYPE_LABELS,
  BIN_PACKING_LABELS,
  BIN_TYPE_LABELS,
  INVENTORY_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  WAREHOUSE_LOCATION_LABELS as L,
  WAREHOUSE_LOCATION_PERMISSIONS,
  WORKSPACE_PATHS,
} from "@/constants";
import { INVENTORY_ROUTES } from "@/constants/inventory";
import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useWorkspaceWarehouse } from "@/lib/workspace";

import { buildLocationRows } from "@/features/warehouse-map/location-list-selectors";
import { useWarehouseLayout } from "@/features/warehouse-map/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { CopyButton } from "@/components/shared/CopyButton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { StatusDot } from "@/components/shared/StatusDot";
import { Button } from "@/components/ui/button";

import { useStockAccess } from "../useLocationListData";
import { LocationBay } from "./LocationBay";
import { LocationCartons } from "./LocationCartons";
import { LocationContains } from "./LocationContains";
import { LocationContents } from "./LocationContents";
import { LocationFacts } from "./LocationFacts";
import { LocationPackingDialog } from "./LocationPackingDialog";
import { RackLocator } from "./RackLocator";

import type { LocationRow } from "@/features/warehouse-map/location-list-selectors";

const D = L.detail;

/** Dòng phụ dưới mã: loại (Bin pallet / Khu vực nhận hàng), kệ, tầng. */
function kindLine(row: LocationRow): string {
  const type = row.binType
    ? BIN_TYPE_LABELS[row.binType]
    : row.areaType
      ? AREA_TYPE_LABELS[row.areaType]
      : null;
  const head = type ? `${L.kind[row.kind]} ${type.toLocaleLowerCase("vi")}` : L.kind[row.kind];
  return row.shelfCode ? `${head}, ${D.shelfLevel(row.shelfCode, row.levelIndex)}` : head;
}

function LocationDetailContent({ code }: { code: string }) {
  const warehouse = useWorkspaceWarehouse();
  const canRead = useCan(WAREHOUSE_LOCATION_PERMISSIONS.read);
  const canSeeMovements = useCan(INVENTORY_PERMISSIONS.movementViewPage);
  const stockOk = useStockAccess(warehouse.prefix).access === "ok";
  // Không đọc được hàng (thiếu quyền / kho không được gán): khoang hàng báo lý do, bảng hàng / thùng ẩn hẳn
  const canReadStock = useCan(STOCK_PACKAGE_PERMISSIONS.read) && stockOk;
  const layout = useWarehouseLayout(warehouse.id, canRead);
  const [packingOpen, setPackingOpen] = useState(false);
  const row = useMemo(
    () =>
      layout.data
        ? buildLocationRows(layout.data, null).find((item) => item.locationCode === code)
        : undefined,
    [layout.data, code],
  );
  const hrefOf = (location: string) =>
    ADMIN_ROUTES.warehouseMap.page(warehouse.prefix, WORKSPACE_PATHS.locationDetail(location));

  if (layout.isError)
    return (
      <LoadErrorState
        inline
        error={layout.error}
        copy={L.errorCopy}
        onRetry={() => void layout.refetch()}
      />
    );
  if (!layout.data) return <PageSkeleton variant="detail" />;
  if (!row)
    return (
      <EmptyState
        icon={<MapPinOff className="size-8" />}
        title={D.notFoundTitle}
        description={D.notFoundDescription(code)}
        action={
          <Button asChild size="sm" variant="outline">
            <Link
              href={ADMIN_ROUTES.warehouseMap.page(warehouse.prefix, WORKSPACE_PATHS.locations)}
            >
              {D.backToList}
            </Link>
          </Button>
        }
      />
    );
  const shelf =
    row.kind === "bin" ? layout.data.shelves.find((item) => item.id === row.placeId) : undefined;

  return (
    <>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-ink-primary font-[family-name:var(--font-display)] text-2xl leading-tight font-semibold tracking-tight">
              {row.locationCode}
            </h1>
            <CopyButton value={row.locationCode} />
          </div>
          <p className="text-ink-secondary flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
            <StatusDot domain="location" status={row.status} size="sm" />
            {kindLine(row)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link href={ADMIN_ROUTES.warehouseMap.place(warehouse.prefix, row.placeId)}>
              <MapIcon className="text-dot-info size-3.5" aria-hidden /> {D.viewOnMap}
            </Link>
          </Button>
          {row.kind === "bin" && canReadStock && (
            <Button size="sm" variant="outline" onClick={() => setPackingOpen(true)}>
              <Box className="text-dot-info size-3.5" aria-hidden /> {BIN_PACKING_LABELS.open}
            </Button>
          )}
          {canSeeMovements && (
            <Button asChild size="sm" variant="outline">
              <Link href={INVENTORY_ROUTES.movementsAt(row.locationCode)}>
                <History className="text-dot-special size-3.5" aria-hidden /> {D.movements}
              </Link>
            </Button>
          )}
        </div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <LocationBay row={row} enabled={stockOk} />
          {canReadStock && (
            <>
              <LocationContains code={row.locationCode} enabled />
              <LocationContents locationCode={row.locationCode} enabled />
              <LocationCartons locationCode={row.locationCode} enabled />
            </>
          )}
        </div>
        <aside className="flex flex-col gap-5 lg:sticky lg:top-0">
          {shelf && (
            <section className="space-y-2">
              <h2 className="text-ink-primary text-[0.8125rem] font-semibold">{D.locator}</h2>
              <RackLocator shelf={shelf} current={row.locationCode} hrefOf={hrefOf} />
            </section>
          )}
          <section className="space-y-1">
            <h2 className="text-ink-primary text-[0.8125rem] font-semibold">{D.facts}</h2>
            <LocationFacts row={row} />
          </section>
        </aside>
      </div>
      {packingOpen && (
        <LocationPackingDialog
          locationCode={row.locationCode}
          onClose={() => setPackingOpen(false)}
        />
      )}
    </>
  );
}

/**
 * Trang chi tiết một vị trí (bin / khu có mã) trong tab Kho (docs 06; docs 20 §4.1), dựng như một khoang hàng: ô kệ
 * với các thùng đang nằm trong đó và tem trên dầm, một câu "đang chứa", rồi bảng hàng / thùng. Cột phải: vị trí trong
 * kệ (đi bin bên cạnh) và thông số. Hàng chỉ hiện ở kho được gán (`DataScope.WAREHOUSE` — BE trả 403 ngoài phạm vi).
 * Trang này được phép lệch bố cục ObjectHeader / ProfileFrame chuẩn (người dùng duyệt 2026-12-02).
 */
export function LocationDetail({ code }: { code: string }) {
  return (
    <PermissionBoundary permissions={[WAREHOUSE_LOCATION_PERMISSIONS.viewPage]} variant="detail">
      <div className="surface-soft surface-compact">
        <LocationDetailContent code={code} />
      </div>
    </PermissionBoundary>
  );
}
