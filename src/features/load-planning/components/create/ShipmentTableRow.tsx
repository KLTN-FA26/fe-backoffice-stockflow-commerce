"use client";

import { UI_LABELS } from "@/constants";
import { FREIGHT_CONSOLIDATION_LABELS as FC } from "@/constants/labels-freight";

import { formatDateTime, formatFixed, formatNumber } from "@/lib/format";

import { formatM3 } from "@/features/load-planning/lib/dims";

import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { TableCell, TableRow } from "@/components/ui/table";

import { RidesWithBadge } from "./RidesWithBadge";

import type { CandidateShipment } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.createForm;

/** Cột tuỳ chọn đang hiện (BE gửi tên khách / tỉnh giao / địa chỉ giao — BE cũ thì không có cột trống). */
export interface ShipmentTableShows {
  customer: boolean;
  province: boolean;
  address: boolean;
}

/**
 * Một lô ứng viên, kèm huy hiệu "Đi cùng …" của hàng giao lại (D58 §2.H). `blocked` (VC-13, tắt ghép đơn): lô khác khách / địa chỉ với lô đã chọn — ô tick khoá và dòng nói vì
 * sao (không chỉ ở `title`, S01-13 / R7).
 */
export function ShipmentTableRow({
  candidate,
  allShipments,
  checked,
  blocked,
  shows,
  onToggle,
}: {
  candidate: CandidateShipment;
  /** Mọi ứng viên (kể cả dòng đang bị ô tìm lọc) — để đổi id lô đi cùng thành mã (D58 §2.H). */
  allShipments: readonly CandidateShipment[];
  checked: boolean;
  blocked: boolean;
  shows: ShipmentTableShows;
  onToggle: (shipmentId: string) => void;
}) {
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
        <span className="font-mono">{candidate.code}</span>
        <RidesWithBadge candidate={candidate} allShipments={allShipments} />
        {blocked && (
          <span id={whyId} className="text-ink-tertiary block text-xs">
            {FC.otherDelivery}
          </span>
        )}
      </TableCell>
      <TableCell className="text-[0.8125rem]">
        <span className="font-mono">{candidate.orderNumber ?? "—"}</span>
        <Badge variant="outline" className="ml-2">
          {candidate.allowPartialShipment ? L.partialAllowed : L.partialNotAllowed}
        </Badge>
      </TableCell>
      {shows.customer && (
        <TableCell className="text-[0.8125rem]">{candidate.customerName ?? "—"}</TableCell>
      )}
      {shows.province && (
        <TableCell className="text-[0.8125rem] whitespace-nowrap">
          {candidate.deliveryProvinceName ?? "—"}
        </TableCell>
      )}
      {/* Ô bảng mặc định không xuống dòng: thiếu `whitespace-normal` địa chỉ dài tràn đè lên cột "Số kiện" bên phải */}
      {shows.address && (
        <TableCell className="text-ink-secondary max-w-64 min-w-40 text-[0.8125rem] break-words whitespace-normal">
          {candidate.deliveryAddressLine ?? "—"}
        </TableCell>
      )}
      <TableCell className="text-right tabular-nums">
        {formatNumber(candidate.packageCount)}
        {candidate.packagesInOtherPlans > 0 && (
          <span className="text-warning-ink block text-xs">
            {L.inOtherPlans(candidate.packagesInOtherPlans)}
          </span>
        )}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatFixed(candidate.weightKg, 1)} kg
      </TableCell>
      <TableCell className="text-right tabular-nums">{formatM3(candidate.volumeMm3)}</TableCell>
      <TableCell className="text-ink-secondary text-[0.8125rem] whitespace-nowrap">
        {candidate.readyAt ? formatDateTime(candidate.readyAt) : "—"}
      </TableCell>
    </TableRow>
  );
}
