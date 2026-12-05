"use client";

import { UI_LABELS } from "@/constants";
import { FREIGHT_CONSOLIDATION_LABELS as FC } from "@/constants/labels-freight";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { ShipmentTableRow } from "./ShipmentTableRow";

import type { CandidateShipment } from "@/features/load-planning/plan-types";
import type { ShipmentTableShows } from "./ShipmentTableRow";
import type { ShipmentWarehouses } from "./warehouse-selection";

const L = UI_LABELS.loadPlan.createForm;
const NONE: ReadonlyMap<string, string> = new Map();

interface Column {
  label: string;
  right?: boolean;
}

/**
 * Cột của bảng lô chờ xuất (cột đầu là ô tick, không nhãn); số cột cho dòng "không có lô nào khớp". Cột "Khách hàng",
 * "Tỉnh giao" (BE PR #488) và "Địa chỉ giao" (VC-13) chỉ hiện khi BE gửi — BE cũ thì bảng như trước, không có cột trống.
 */
function columnsOf(shows: ShipmentTableShows): readonly Column[] {
  return [
    { label: "" },
    { label: L.shipmentCode },
    ...(shows.warehouse ? [{ label: L.warehouseColumn }] : []),
    { label: L.order },
    ...(shows.customer ? [{ label: L.customer }] : []),
    ...(shows.province ? [{ label: L.province }] : []),
    ...(shows.address ? [{ label: FC.address }] : []),
    { label: L.packageCount, right: true },
    { label: L.weight, right: true },
    { label: L.volume, right: true },
    { label: L.readyAt },
  ];
}

/**
 * Bảng lô giao ứng viên: tick chọn, mã lô (kèm "Đi cùng …", D58 §2.H), đơn (kèm có cho giao một phần không), khách / tỉnh / địa chỉ giao, số kiện, khối
 * lượng, thể tích, giờ sẵn sàng. `blocked`: lô bị khoá → lý do (VC-13: khác khách / địa chỉ với lô đã chọn khi tắt ghép đơn;
 * khác kho với lô đã chọn). `warehouses` có thì thêm cột kho (màn lập mới, lô của nhiều kho).
 */
export function ShipmentTable({
  shipments,
  allShipments,
  selected,
  onToggle,
  blocked = NONE,
  warehouses,
}: {
  shipments: readonly CandidateShipment[];
  /** Mọi ứng viên (kể cả dòng đang bị ô tìm lọc) — để đổi id lô đi cùng thành mã. */
  allShipments: readonly CandidateShipment[];
  selected: ReadonlySet<string>;
  onToggle: (shipmentId: string) => void;
  blocked?: ReadonlyMap<string, string>;
  warehouses?: ShipmentWarehouses;
}) {
  const shows: ShipmentTableShows = {
    warehouse: !!warehouses,
    customer: shipments.some((c) => !!c.customerName),
    province: shipments.some((c) => !!c.deliveryProvinceName),
    address: shipments.some((c) => !!c.deliveryAddressLine),
  };
  const columns = columnsOf(shows);
  return (
    <div className="border-border-default overflow-x-auto rounded-[var(--r-sm)] border">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead
                key={column.label || "select"}
                className={column.right ? "text-right" : column.label ? undefined : "w-8"}
              >
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shipments.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                className="text-ink-tertiary text-center text-[0.8125rem]"
              >
                {L.searchEmpty}
              </TableCell>
            </TableRow>
          )}
          {shipments.map((candidate) => (
            <ShipmentTableRow
              key={candidate.shipmentId}
              candidate={candidate}
              allShipments={allShipments}
              checked={selected.has(candidate.shipmentId)}
              blockedReason={blocked.get(candidate.shipmentId) ?? null}
              warehouseLabel={
                warehouses ? warehouses.label(warehouses.of.get(candidate.shipmentId) ?? "") : null
              }
              shows={shows}
              onToggle={onToggle}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
