"use client";

import { ArrowLeft } from "lucide-react";

import { INVENTORY_LABELS } from "@/constants/inventory";
import { QUARANTINE_RETURN_LABELS } from "@/constants/labels-quarantine-returns";
import { STOCK_PACKAGE_PERMISSIONS, WAREHOUSE_LOCATION_PERMISSIONS } from "@/constants/permissions";
import { QUARANTINE_LABELS, QUARANTINE_LIMITS } from "@/constants/quarantine";

import { usePermissionChecker } from "@/lib/auth";
import { useWarehouseAreas } from "@/lib/references/warehouse-layout";
import { useAppStore } from "@/lib/store/use-app-store";

import { ScanInput } from "@/components/backoffice/ScanInput";
import { Alert } from "@/components/shared/Alert";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { quarantineActionError } from "../quarantine-errors";
import { useCarton, useQuarantinedReturns } from "../quarantine-queries";
import { findReturn } from "../quarantine-return-selectors";
import { cartonLookupInput } from "../quarantine-schemas";
import { useQuarantineFilters } from "../use-quarantine-filters";
import { useQuarantineReturnScan } from "../use-quarantine-return-scan";
import { InventoryOffline } from "./InventoryFeedback";
import { InventoryPermissionGate } from "./InventoryPermissionGate";
import { QuarantineCartonCard } from "./QuarantineCartonCard";
import { QuarantineList } from "./QuarantineList";
import { QuarantineReturnCartons } from "./QuarantineReturnCartons";
import { QuarantineReturnList } from "./QuarantineReturnList";

const L = QUARANTINE_LABELS;
const R = QUARANTINE_RETURN_LABELS.selected;

export function QuarantineDecision() {
  return (
    <InventoryPermissionGate
      allOf={[STOCK_PACKAGE_PERMISSIONS.viewPage, STOCK_PACKAGE_PERMISSIONS.read]}
      variant="form"
    >
      <QuarantineDecisionContent />
    </InventoryPermissionGate>
  );
}

/** Khu QUARANTINE đầu tiên của kho đang chọn — mặc định cho danh sách (cần `warehouse-locations:READ`, như phiếu nhận hàng hoàn). */
function useDefaultQuarantineArea(): string | null {
  const can = usePermissionChecker();
  const warehouseId = useAppStore((state) => state.warehouseId);
  const areas = useWarehouseAreas(
    warehouseId ?? undefined,
    can(WAREHOUSE_LOCATION_PERMISSIONS.read),
  );
  return areas.data?.find((area) => area.type === "QUARANTINE")?.locationCode ?? null;
}

/**
 * Màn Cách ly (docs 20 §4.8, WF-05 §4.4): danh sách đơn có hàng hoàn đang cách ly → LPN dự kiến của một phiếu hoàn →
 * một thùng. Quét tay một LPN và danh sách thùng theo khu vẫn giữ cho hàng cách ly khác (thùng lỗi phát hiện sau nhập).
 */
function QuarantineDecisionContent() {
  // LPN, khu, SKU và phiếu hoàn đang xử lý trên URL: F5 / sao chép link giữ nguyên (state-persistence).
  const filters = useQuarantineFilters(useDefaultQuarantineArea());
  const returns = useQuarantinedReturns();
  const entry = findReturn(returns.data, filters.receipt);
  const scan = useQuarantineReturnScan(entry, (lpn) => void filters.openCarton(lpn));
  const parsed = cartonLookupInput.safeParse({ lpn: filters.lpn });
  const carton = useCarton(parsed.success ? parsed.data.lpn : "");
  const receiptGone = Boolean(filters.receipt) && returns.isSuccess && !entry;
  return (
    <div className="surface-soft surface-compact space-y-[var(--card-pad)]">
      <h1 className="sr-only">{L.title}</h1>
      <InventoryOffline />
      <ScanInput
        id="quarantine-lpn"
        label={entry ? R.scanLabel : L.lookupLabel}
        placeholder={entry ? R.scanPlaceholder : L.lookupPlaceholder}
        maxLength={QUARANTINE_LIMITS.lpnLength}
        feedback={scan.feedback}
        onScan={scan.onScan}
      />
      {receiptGone && <Alert tone="info">{R.gone}</Alert>}
      {parsed.success ? (
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              scan.clear();
              void filters.closeCarton();
            }}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" /> {entry ? R.back : L.backToList}
          </Button>
          {carton.isLoading ? (
            <PageSkeleton variant="detail" />
          ) : carton.isError ? (
            <EmptyState
              title={L.loadError}
              description={quarantineActionError(carton.error).detail}
              action={
                <Button type="button" variant="outline" onClick={() => void carton.refetch()}>
                  {INVENTORY_LABELS.retry}
                </Button>
              }
            />
          ) : (
            carton.data && (
              <QuarantineCartonCard
                carton={carton.data}
                returnReceiptId={entry?.origin.returnReceiptId ?? null}
              />
            )
          )}
        </>
      ) : entry ? (
        <QuarantineReturnCartons
          entry={entry}
          onBack={() => {
            scan.clear();
            void filters.closeReturn();
          }}
          onOpen={(lpn) => void filters.openCarton(lpn)}
        />
      ) : (
        <>
          <QuarantineReturnList onOpen={(receiptId) => void filters.openReturn(receiptId)} />
          <QuarantineList filters={filters} />
        </>
      )}
    </div>
  );
}
