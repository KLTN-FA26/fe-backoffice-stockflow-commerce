"use client";

import { UI_LABELS } from "@/constants";
import { formatDateTime, formatFixed, formatNumber } from "@/lib/format";

import { formatM3 } from "@/features/load-planning/lib/dims";

import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { TableCell, TableRow } from "@/components/ui/table";
import { CELL } from "@/components/shared/column-helpers";

import { RidesWithBadge } from "./RidesWithBadge";

import type { CandidateShipment } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.createForm;

/** Cột tuỳ chọn đang hiện (BE gửi tên khách / tỉnh giao / địa chỉ giao — BE cũ thì không có cột trống). */
export interface ShipmentTableShows {
  /** Cột kho — chỉ màn lập mới (lô của mọi kho được xem). */
  warehouse: boolean;
  customer: boolean;
  province: boolean;
  address: boolean;
}

/**
 * Một lô ứng viên, kèm huy hiệu "Đi cùng …" của hàng giao lại (D58 §2.H). `blockedReason`: lô không chọn được cùng lô
 * đã chọn (VC-13 tắt ghép đơn: khác khách / địa chỉ; khác kho) — ô tick khoá và dòng nói vì sao (không chỉ ở `title`,
 * S01-13 / R7).
 */
export function ShipmentTableRow({
  candidate,
  allShipments,
  checked,
  blockedReason,
  warehouseLabel,
  shows,
  onToggle,
}: {
  candidate: CandidateShipment;
  /** Mọi ứng viên (kể cả dòng đang bị ô tìm lọc) — để đổi id lô đi cùng thành mã (D58 §2.H). */
  allShipments: readonly CandidateShipment[];
  checked: boolean;
  blockedReason: string | null;
  /** Nhãn kho của lô ("mã · tên"); chỉ dùng khi `shows.warehouse`. */
  warehouseLabel: string | null;
  shows: ShipmentTableShows;
  onToggle: (shipmentId: string) => void;
}) {
  const blocked = blockedReason !== null;
  const whyId = `shipment-${candidate.shipmentId}-blocked`;
  return (
    <TableRow data-state={checked ? "selected" : undefined}>
      <TableCell>
        {/* Bọc flex: input ẩn (absolute) của Checkbox nằm cạnh nút thay vì rơi xuống dưới ô, làm bảng
            có thanh cuộn dọc thừa */}
        <div className="flex">
          <Checkbox
            checked={checked}
            disabled={blocked}
            onCheckedChange={() => onToggle(candidate.shipmentId)}
            aria-label={`${L.shipmentCode} ${candidate.code}`}
            aria-describedby={blocked ? whyId : undefined}
          />
        </div>
      </TableCell>
      <TableCell className="text-[0.8125rem]">
        <span className={CELL.sku}>{candidate.code}</span>
        <RidesWithBadge candidate={candidate} allShipments={allShipments} />
        {blocked && (
          <span id={whyId} className="text-ink-tertiary block text-xs">
            {blockedReason}
          </span>
        )}
      </TableCell>
      {shows.warehouse && (
        <TableCell className={`${CELL.text} whitespace-nowrap`}>{warehouseLabel ?? "—"}</TableCell>
      )}
      <TableCell className="text-[0.8125rem]">
        <span className={CELL.ref}>{candidate.orderNumber ?? "—"}</span>
        <Badge variant="outline" className="ml-2">
          {candidate.allowPartialShipment ? L.partialAllowed : L.partialNotAllowed}
        </Badge>
      </TableCell>
      {shows.customer && (
        <TableCell className={CELL.name}>{candidate.customerName ?? "—"}</TableCell>
      )}
      {shows.province && (
        <TableCell className={`${CELL.text} whitespace-nowrap`}>
          {candidate.deliveryProvinceName ?? "—"}
        </TableCell>
      )}
      {/* Ô bảng mặc định không xuống dòng: thiếu `whitespace-normal` địa chỉ dài tràn đè lên cột "Số kiện" bên phải */}
      {shows.address && (
        <TableCell className="text-ink-secondary max-w-64 min-w-40 text-[0.8125rem] break-words whitespace-normal">
          {candidate.deliveryAddressLine ?? "—"}
        </TableCell>
      )}
      <TableCell className={`text-right ${CELL.number}`}>
        {formatNumber(candidate.packageCount)}
        {candidate.packagesInOtherPlans > 0 && (
          <span className="text-warning-ink block font-sans text-xs font-normal">
            {L.inOtherPlans(candidate.packagesInOtherPlans)}
          </span>
        )}
      </TableCell>
      <TableCell className={`text-right ${CELL.number}`}>
        {formatFixed(candidate.weightKg, 1)} kg
      </TableCell>
      <TableCell className={`text-right ${CELL.number}`}>{formatM3(candidate.volumeMm3)}</TableCell>
      <TableCell className={CELL.date}>
        {candidate.readyAt ? formatDateTime(candidate.readyAt) : "—"}
      </TableCell>
    </TableRow>
  );
}
