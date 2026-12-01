"use client";

import { useState } from "react";

import { INVENTORY_LABELS, INVENTORY_PAGE_SIZES } from "@/constants/inventory";
import { INVENTORY_PERMISSIONS } from "@/constants/permissions";
import { PAGE_SIZE } from "@/constants/table";

import { usePermissionChecker } from "@/lib/auth";

import { DataTable } from "@/components/shared/DataTable";
import { DetailSection } from "@/components/shared/DetailSection";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useMovements } from "../queries";
import { InventoryError, InventoryNoMovements } from "./InventoryFeedback";
import { buildMovementColumns } from "./inventory-columns";
import { serverPage } from "./inventory-page";

// Mục đã thuộc một SKU — bỏ cột SKU lặp lại trên mọi dòng
const MOVEMENT_COLUMNS = buildMovementColumns().filter((column) => column.key !== "sku");

/**
 * Sổ kho của một SKU (`GET /inventory/movements?sku=`), mới nhất trước như BE trả. Chỉ mount khi có
 * inventory-stock-movements:READ — UI-only, Backend phải re-check (StockOperationsController).
 */
export function SkuMovementsSection({
  sku,
  inWarehouseTab = false,
}: {
  sku: string;
  /** Mở trong tab "Kho": BE chưa lọc sổ kho theo kho → tiêu đề nói rõ là mọi kho. */
  inWarehouseTab?: boolean;
}) {
  const can = usePermissionChecker();
  if (!can(INVENTORY_PERMISSIONS.movementRead)) return null;
  const title = inWarehouseTab
    ? INVENTORY_LABELS.skuMovementsAllWarehousesTitle
    : INVENTORY_LABELS.skuMovementsTitle;
  return <SkuMovementsContent sku={sku} title={title} />;
}

function SkuMovementsContent({ sku, title }: { sku: string; title: string }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState<number>(PAGE_SIZE.md);
  const query = useMovements({ sku, page: page - 1, size });

  return (
    // Bảng tự có khung → mục `bare`, không lồng card (backoffice-erp-ui B14)
    <DetailSection bare title={title}>
      {query.isLoading ? (
        <PageSkeleton variant="list" />
      ) : query.isError ? (
        <InventoryError error={query.error} retry={() => void query.refetch()} />
      ) : (
        query.data && (
          <div aria-busy={query.isFetching}>
            <DataTable
              columns={MOVEMENT_COLUMNS}
              data={query.data.items}
              rowKey={(row) => row.movementId}
              caption={title}
              pageSize={size}
              pageSizeOptions={INVENTORY_PAGE_SIZES}
              serverPagination={serverPage(query.data, {
                setPage,
                setSize: (next) => {
                  setSize(next);
                  setPage(1);
                },
              })}
              emptyState={<InventoryNoMovements />}
            />
          </div>
        )
      )}
    </DetailSection>
  );
}
