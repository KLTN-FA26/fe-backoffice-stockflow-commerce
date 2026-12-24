"use client";

import { QUARANTINE_LABELS } from "@/constants/quarantine";

import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { StatusDot } from "@/components/shared/StatusDot";

import {
  cartonStatusLabel,
  isOpenedOnReturn,
  isQuarantined,
  returnOwnershipBadge,
} from "../quarantine-lifecycle";
import { QuarantineActions } from "./QuarantineActions";

import type { StockPackageDetail } from "../quarantine-types";

const L = QUARANTINE_LABELS;

/**
 * Một thùng đang xem (docs 20 §4.8): dữ kiện của thùng và thao tác cách ly / gỡ cách ly / ghi giảm. `returnReceiptId`
 * (WF-05): đang xử lý thùng của một phiếu hoàn — gỡ cách ly gửi kèm để BE kiểm đúng phiếu.
 */
export function QuarantineCartonCard({
  carton,
  returnReceiptId,
}: {
  carton: StockPackageDetail;
  returnReceiptId?: string | null;
}) {
  const ownership = returnOwnershipBadge(carton);
  return (
    <div className="space-y-[var(--card-pad)]">
      <DetailPanel
        title={carton.lpn}
        progress={<StatusDot domain="stock" status={cartonStatusLabel(carton.status)} size="sm" />}
      >
        <FactGrid columns={3}>
          <Fact label={L.sku} mono>
            {carton.sku}
          </Fact>
          <Fact label={L.lot} mono>
            {carton.lotNumber ?? L.missing}
          </Fact>
          <Fact label={L.location} mono>
            {carton.locationCode ?? L.missing}
          </Fact>
          <Fact label={L.onHand}>{formatNumber(carton.onHand)}</Fact>
          <Fact label={L.reserved}>{formatNumber(carton.reserved)}</Fact>
          <Fact label={L.stockStatus}>
            {isQuarantined(carton) ? L.quarantined : L.notQuarantined}
          </Fact>
          {isOpenedOnReturn(carton) && (
            <Fact label={L.openedOnReturn}>
              {carton.returnOpenedAt ? formatDateTime(carton.returnOpenedAt) : L.openedOnReturnYes}
            </Fact>
          )}
          {/* Audit r3 RAD-4: "Chờ duyệt hoàn tiền — RMA-…" / "Hàng của khách (giữ hộ) — RMA-…" */}
          {ownership && <Fact label={L.returnOwnership}>{ownership}</Fact>}
        </FactGrid>
      </DetailPanel>
      <QuarantineActions carton={carton} returnReceiptId={returnReceiptId} />
    </div>
  );
}
