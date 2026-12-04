"use client";

import { INVENTORY_LABELS } from "@/constants/inventory";

import { Alert } from "@/components/shared/Alert";
import { DetailSection } from "@/components/shared/DetailSection";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useStockLevels } from "../queries";
import { InventoryError } from "./InventoryFeedback";
import { StockLevelsTable } from "./StockLevelsTable";
import { WarehouseInventorySection } from "./WarehouseInventorySection";

/**
 * Stock of one SKU (mounted only with inventory-stock-items:READ). Levels come back complete for
 * every warehouse in scope — the backend does not page them, so neither does this table.
 */
export function StockOverviewSection({
  sku,
  canResolveWarehouse,
  warehouseCode,
  onSelectWarehouse,
  onlyWarehouse = false,
  titled = true,
}: {
  sku: string;
  /** warehouse-warehouses:READ held too: only then is the warehouse resolved and drilled into. */
  canResolveWarehouse: boolean;
  warehouseCode: string | null;
  onSelectWarehouse: (code: string | null) => void;
  /** Tab "Kho": chỉ hiện dòng của `warehouseCode` (BE trả mọi kho trong phạm vi người gọi). */
  onlyWarehouse?: boolean;
  /** Mục nằm trong tab cùng tên → bảng "Tồn theo kho" không lặp tiêu đề (backoffice-erp-ui B14). */
  titled?: boolean;
}) {
  const levels = useStockLevels(sku);
  const rows =
    onlyWarehouse && levels.data
      ? levels.data.filter((level) => level.warehouseCode === warehouseCode)
      : levels.data;

  // Chưa chọn kho → kho đầu tiên của bảng (chỉ khi tra được kho, không thì mỗi lần mở đều hiện cảnh báo thiếu quyền)
  const code = warehouseCode ?? (canResolveWarehouse ? (rows?.[0]?.warehouseCode ?? null) : null);
  const options = (rows ?? []).map((level) => level.warehouseCode);
  // Tab "Kho" khoá vào một kho; một kho thì không có gì để chọn
  const picker = !onlyWarehouse && code && options.length > 1 && (
    <Select value={code} onValueChange={onSelectWarehouse}>
      <SelectTrigger size="sm" aria-label={INVENTORY_LABELS.warehousePicker} className="min-w-32">
        <SelectValue />
      </SelectTrigger>
      <SelectContent title={INVENTORY_LABELS.warehouse}>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const levelsTable = (
    <>
      {levels.isLoading ? (
        <PageSkeleton variant="list" />
      ) : levels.isError ? (
        <InventoryError error={levels.error} retry={() => void levels.refetch()} />
      ) : rows?.length ? (
        <StockLevelsTable levels={rows} />
      ) : (
        <EmptyState
          title={INVENTORY_LABELS.noStockLevels}
          description={INVENTORY_LABELS.noStockLevelsDescription}
        />
      )}
    </>
  );

  return (
    // Bảng tự có khung → mục `bare`, không lồng card (backoffice-erp-ui B14); vị trí / lô của kho đang chọn ngay dưới
    <div className="space-y-6">
      {titled ? (
        <DetailSection bare title={INVENTORY_LABELS.stockLevelsTitle}>
          {levelsTable}
        </DetailSection>
      ) : (
        levelsTable
      )}
      {code && (
        <DetailSection
          bare
          // Không có ô chọn (tab Kho / chỉ một kho) → mã kho nằm ở tiêu đề
          title={
            picker
              ? INVENTORY_LABELS.stockItemsTitle
              : `${INVENTORY_LABELS.stockItemsTitle} · ${code}`
          }
          actions={picker || undefined}
        >
          {canResolveWarehouse ? (
            <WarehouseInventorySection key={code} sku={sku} warehouseCode={code} />
          ) : (
            // No directory permission: the id cannot be known, so no directory or stock-item read.
            <div role="alert">
              <Alert tone="warning" title={`${INVENTORY_LABELS.directoryForbidden}: ${code}`}>
                {INVENTORY_LABELS.warehouseDetailUnavailable}
              </Alert>
            </div>
          )}
        </DetailSection>
      )}
    </div>
  );
}
