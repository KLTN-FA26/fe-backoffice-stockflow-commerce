"use client";

import { useState } from "react";

import { LOAD_PLAN_LIMITS, UI_LABELS } from "@/constants";
import { FREIGHT_CONSOLIDATION_LABELS as FC } from "@/constants/labels-freight";

import { formatNumber } from "@/lib/format";

import { formatM3Value } from "@/features/load-planning/lib/dims";
import { shipmentMatches, sortByReadyAt, totalsOf } from "@/features/load-planning/plan-selectors";
import { companionsToAdd, missingCompanions } from "@/features/load-planning/ride-together";

import { Alert } from "@/components/shared/Alert";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

import { MissingCompanionsAlert } from "./MissingCompanionsAlert";
import {
  blockedShipmentIds,
  companionsWithinKey,
  lockedDeliveryKey,
  selectableForAll,
} from "./shipment-selection";
import { ShipmentTable } from "./ShipmentTable";
import {
  inWarehouse,
  otherWarehouseShipmentIds,
  selectAllWarehouseId,
} from "./warehouse-selection";

import type { CandidateShipment } from "@/features/load-planning/plan-types";
import type { ShipmentWarehouses } from "./warehouse-selection";

const L = UI_LABELS.loadPlan.createForm;
const NO_WAREHOUSES: ReadonlyMap<string, string> = new Map();

interface ShipmentPickerProps {
  candidates: readonly CandidateShipment[] | undefined;
  loading: boolean;
  /** Lỗi tải danh sách lô: câu của BE đã biết (vd kho ngoài phạm vi) hoặc câu chung. */
  failed: string | null;
  selected: ReadonlySet<string>;
  onToggle: (shipmentId: string) => void;
  onSetAll: (shipmentIds: readonly string[]) => void;
  /**
   * VC-13: công tắc ghép đơn của kế hoạch (lập mới: giá trị hiện tại; đổi đầu vào: ảnh chụp của kế hoạch). `false` → một
   * khách tới một địa chỉ; `null` = chưa biết (không khoá trước, BE vẫn chặn).
   */
  consolidationAllowed?: boolean | null;
  /**
   * Màn lập mới: lô của mọi kho được xem, mỗi dòng có cột kho; chọn lô đầu tiên khoá kho, lô kho khác bị chặn kèm lý do.
   * Hộp thoại đổi đầu vào của một kế hoạch (cùng một kho) không truyền.
   */
  warehouses?: ShipmentWarehouses;
}

/**
 * Chọn lô giao nguyên xe chờ xuất của kho (LP-5: chọn NGUYÊN lô — kế hoạch lấy mọi kiện của lô mà kế hoạch khác chưa
 * giữ). Lô có kiện đang ở kế hoạch khác được nhắc rõ; đơn không cho giao một phần được đánh dấu (LP-4). Sắp theo giờ
 * sẵn sàng (sớm nhất trước), ô tìm theo mã lô / số đơn (ô tìm thường — lọc bảng, R2), tổng đang chọn gồm khối lượng và
 * thể tích để so với tải trọng loại xe. Chọn lô có cờ đi cùng kéo theo các lô đi cùng (D58 §2.H); tắt ghép đơn thì lô đã
 * chọn khoá các lô khác khách / địa chỉ (VC-13) và lô đi cùng khác khoá không được tự thêm. Có `warehouses` thì chọn lô đầu
 * tiên khoá kho: lô kho khác bị chặn, "Chọn tất cả" và lô đi cùng chỉ lấy trong kho đó.
 */
export function ShipmentPicker({
  candidates,
  loading,
  failed,
  selected,
  onToggle,
  onSetAll,
  consolidationAllowed = null,
  warehouses,
}: ShipmentPickerProps) {
  const [query, setQuery] = useState("");
  if (loading) return <Skeleton className="h-24 w-full" aria-label={L.shipmentsTitle} />;
  if (failed !== null) return <Alert tone="danger">{failed}</Alert>;
  if (!candidates || candidates.length === 0)
    return <p className="text-ink-tertiary text-sm">{L.shipmentsEmpty}</p>;
  const totals = totalsOf(candidates, selected);
  const ordered = sortByReadyAt(candidates);
  const shown = ordered.filter((c) => shipmentMatches(c, query));
  const key = lockedDeliveryKey(ordered, selected, consolidationAllowed);
  const warehouseOf = warehouses?.of ?? NO_WAREHOUSES;
  // "Chọn tất cả" chỉ lấy lô của MỘT kho (kho đã khoá, chưa khoá thì kho của lô sớm nhất)
  const target = warehouses
    ? selectAllWarehouseId(ordered, warehouseOf, warehouses.lockedId)
    : null;
  const inTarget = inWarehouse(ordered, warehouseOf, target);
  const pickable = selectableForAll(inTarget, key, consolidationAllowed);
  // S01-17: một kế hoạch nhận tối đa `shipmentsMax` lô; nhiều hơn thì "Chọn tất cả" chỉ lấy các lô sẵn sàng sớm nhất — nói rõ,
  // không âm thầm cắt
  const limit = LOAD_PLAN_LIMITS.shipmentsMax;
  const overLimit = inTarget.length > limit;
  const allSelected = overLimit ? selected.size >= limit : pickable.every((id) => selected.has(id));
  // D58 §2.H: chọn lô có cờ đi cùng → chọn luôn các lô đi cùng (trong khoá giao khi tắt ghép đơn); bỏ chọn thì không kéo
  // theo, chỉ cảnh báo
  const toggle = (shipmentId: string) => {
    const companions = companionsWithinKey(
      candidates,
      shipmentId,
      companionsToAdd(candidates, selected, shipmentId),
      key,
      consolidationAllowed,
    ).filter((id) => !warehouses || warehouseOf.get(id) === warehouseOf.get(shipmentId));
    if (companions.length === 0) onToggle(shipmentId);
    else onSetAll([...selected, shipmentId, ...companions]);
  };
  // Vì sao lô bị chặn: khác kho thắng khác khách / địa chỉ (cùng lúc xảy ra thì kho là lý do gốc)
  const blockedReasons = new Map<string, string>();
  for (const id of blockedShipmentIds(ordered, selected, key))
    blockedReasons.set(id, FC.otherDelivery);
  if (warehouses)
    for (const id of otherWarehouseShipmentIds(ordered, warehouseOf, selected, warehouses.lockedId))
      blockedReasons.set(id, L.otherWarehouse);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-ink-secondary text-[0.8125rem]" aria-live="polite">
          {L.selectedSummary(totals.shipments, totals.packages)}
          {totals.shipments > 0 &&
            L.selectedLoad(
              formatNumber(Math.round(totals.weightKg)),
              formatM3Value(totals.volumeMm3),
            )}
        </span>
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() => onSetAll(allSelected ? [] : pickable.slice(0, limit))}
        >
          {allSelected ? L.clearAll : overLimit ? L.selectFirst(limit) : L.selectAll}
        </Button>
      </div>
      {overLimit && <Alert tone="info">{L.overLimit(inTarget.length, limit)}</Alert>}
      {consolidationAllowed === false && (
        <p className="text-ink-tertiary text-xs">{FC.offNotice}</p>
      )}
      {candidates.length >= LOAD_PLAN_LIMITS.shipmentSearchFrom && (
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={L.searchPlaceholder}
          aria-label={L.searchPlaceholder}
          className={`${FORM_INPUT_CLASS} max-w-sm`}
        />
      )}
      <MissingCompanionsAlert missing={missingCompanions(candidates, selected)} />
      <ShipmentTable
        shipments={shown}
        allShipments={candidates}
        selected={selected}
        onToggle={toggle}
        blocked={blockedReasons}
        warehouses={warehouses}
      />
    </div>
  );
}
