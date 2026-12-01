"use client";

import { QUARANTINE_LABELS } from "@/constants/quarantine";

import { formatDateTime } from "@/lib/format/date";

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
  const facts = [
    [L.lpn, carton.lpn],
    [L.sku, carton.sku],
    [L.lot, carton.lotNumber],
    [L.location, carton.locationCode],
    [L.onHand, carton.onHand.toLocaleString("vi-VN")],
    [L.reserved, carton.reserved.toLocaleString("vi-VN")],
    [L.stockStatus, isQuarantined(carton) ? L.quarantined : L.notQuarantined],
    ...(isOpenedOnReturn(carton)
      ? ([
          [
            L.openedOnReturn,
            carton.returnOpenedAt ? formatDateTime(carton.returnOpenedAt) : L.openedOnReturnYes,
          ],
        ] as const)
      : []),
    // Audit r3 RAD-4: "Chờ duyệt hoàn tiền — RMA-…" / "Hàng của khách (giữ hộ) — RMA-…"
    ...(returnOwnershipBadge(carton)
      ? ([[L.returnOwnership, returnOwnershipBadge(carton)]] as const)
      : []),
  ];
  return (
    <div className="space-y-[var(--card-pad)]">
      <StatusDot domain="stock" status={cartonStatusLabel(carton.status)} />
      <dl className="border-border-default bg-bg-surface grid grid-cols-1 gap-[var(--card-pad)] rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-(--card-shadow) md:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-ink-secondary text-sm">{label}</dt>
            <dd className="break-words tabular-nums">{value ?? L.missing}</dd>
          </div>
        ))}
      </dl>
      <QuarantineActions carton={carton} returnReceiptId={returnReceiptId} />
    </div>
  );
}
