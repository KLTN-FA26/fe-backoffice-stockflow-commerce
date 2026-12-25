"use client";

import Link from "next/link";
import { Map as MapIcon, Percent } from "lucide-react";

import { ADMIN_ROUTES, UI_LABELS, WAREHOUSE_CAPACITY_LIMITS as LIMITS } from "@/constants";
import { formatDecimal } from "@/lib/format";

import { factorPercentText } from "@/features/warehouse-capacity/selectors";

import { ToneDot } from "@/components/shared/column-helpers";
import { ObjectHeader, ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";
import { Button } from "@/components/ui/button";

import { formatM3Unit } from "../parts";

import type { CapacityActions } from "@/features/warehouse-capacity/lifecycle";
import type { CapacityBoard } from "@/features/warehouse-capacity/types";

const L = UI_LABELS.warehouseCapacity;
const ACTION = "h-(--action-h) px-(--action-px)";

/**
 * Đầu trang và khung hồ sơ của kho (backoffice-erp-ui mục 10–11): mã kho, trạng thái, tên kho; hệ số sử dụng (docs 06 §4.6
 * bước 2, C43), thể tích bin trước hệ số và tải trọng đang chiếm (bước 3 — kg chỉ để tham khảo). Nút sửa hệ số / mở bản
 * đồ theo `capacityActions`.
 */
export function CapacityHeaderCard({
  board,
  actions,
  onEditFactor,
}: {
  board: CapacityBoard;
  actions: CapacityActions;
  onEditFactor: () => void;
}) {
  return (
    <>
      <ObjectHeader
        name={board.warehouseCode}
        status={
          <ToneDot
            tone={board.active ? "positive" : "muted"}
            label={board.active ? L.active : L.inactive}
          />
        }
        meta={<span>{board.warehouseName}</span>}
        actions={
          (actions.editFactor || actions.openMap) && (
            <div className="flex flex-wrap gap-2">
              {actions.editFactor && (
                <Button type="button" variant="outline" className={ACTION} onClick={onEditFactor}>
                  <Percent className="size-3.5" aria-hidden /> {L.editFactor}
                </Button>
              )}
              {actions.openMap && (
                <Button asChild variant="outline" className={ACTION}>
                  <Link href={ADMIN_ROUTES.warehouseMap.of(board.warehouseCode)}>
                    <MapIcon className="size-3.5" aria-hidden /> {L.openMap}
                  </Link>
                </Button>
              )}
            </div>
          )
        }
      />
      <ProfileFrame label={L.general}>
        <ProfileFact label={L.factor} span={2}>
          {factorPercentText(board.utilizationFactor)}%
          <span className="text-ink-tertiary block text-xs font-normal">{L.factorHint}</span>
        </ProfileFact>
        <ProfileFact label={L.metric.binVolume}>{formatM3Unit(board.binVolumeM3)}</ProfileFact>
        <ProfileFact label={L.metric.occupiedKg}>
          {formatDecimal(board.occupiedKg, LIMITS.volumeDecimals)} {L.unitKg}
        </ProfileFact>
      </ProfileFrame>
    </>
  );
}
