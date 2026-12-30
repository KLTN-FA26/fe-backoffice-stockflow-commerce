import Link from "next/link";
import { cn } from "cn";

import {
  ADMIN_ROUTES,
  ORDER_DELIVERY_FAILURE_LABELS,
  ORDER_SHIPMENT_STATUS_DISPLAY,
  SHIPMENT_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { useCan, usePermissionChecker } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { DOC_CELL, DOC_GROUP_CLASS, DocumentTable } from "@/components/shared/DocumentTable";
import { StatusDot } from "@/components/shared/StatusDot";

import { canCloseLostShipment } from "../delivery-failure-lifecycle";

import { LostShipmentClosureAction } from "./delivery-failure/LostShipmentClosureAction";

import type { DocumentTableColumn } from "@/components/shared/DocumentTable";
import type { Order, OrderShipment } from "../types";

interface OrderShipmentsProps {
  order: Pick<Order, "orderId" | "orderNumber" | "status" | "shipments" | "lines" | "version">;
}

const L = UI_LABELS.shipping.orderShipments;

const COLUMNS: DocumentTableColumn[] = [
  { key: "lot", label: L.columns.lot, width: "w-24" },
  { key: "status", label: L.columns.status, width: "w-52" },
  { key: "handedOver", label: L.columns.handedOver, width: "w-44" },
  { key: "outcome", label: L.columns.outcome, width: "w-56" },
  { key: "goods", label: L.columns.goods },
];

/** Lý do BE lạ (`UNKNOWN`) → câu trung tính, không đoán thành một lý do cụ thể. */
function failureLabel(reason: NonNullable<OrderShipment["failureReason"]>): string {
  return reason === "UNKNOWN" ? L.reasonUnknown : ORDER_DELIVERY_FAILURE_LABELS[reason];
}

/** What left in the lot: the SKU at the left, the pieces at the right. */
function Goods({
  lines,
  skuOf,
}: {
  lines: OrderShipment["lines"];
  skuOf: ReadonlyMap<string, string | null | undefined>;
}) {
  return (
    <ul className="space-y-1 text-[0.8125rem]">
      {lines.map((line) => (
        <li key={line.lineId} className="flex justify-between gap-3">
          <span className={cn(DOC_CELL.code, "min-w-0 break-words")}>
            {skuOf.get(line.lineId) ?? line.lineId}
          </span>
          <span className="shrink-0 tabular-nums">{L.pieces(line.quantity)}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Các lô giao đã bàn giao cho bên vận chuyển (split shipments, G4-Q3), cũ nhất trước.
 * Mỗi lô có trạng thái riêng; đơn không chia lô thì không hiện bảng này. Tiền của lô không nằm ở đây: `OrderResponse.
 * Shipment` không có giá trị / công nợ / COD (BE 4B-10) — tiền ở các đợt thanh toán (WF-05 BO-08). Lô bên vận chuyển báo thất lạc
 * có "Đóng phần thất lạc" (Q-12).
 */
export function OrderShipments({ order }: OrderShipmentsProps) {
  // Lô giao của đơn CHÍNH là lô giao của kho (`fk_order_shipment_shipment`, BE PR #137): cùng id. Mở
  // chi tiết lô cần quyền đọc `fulfillment-shipments` — thiếu thì chỉ hiện chữ, không dẫn tới trang 403.
  // UI-only — Backend phải re-check (GET /fulfillment/shipments/{id}).
  const canOpenShipment = useCan(SHIPMENT_PERMISSIONS.read);
  const can = usePermissionChecker();
  if (order.shipments.length === 0) return null;
  const skuOf = new Map(order.lines.map((line) => [line.lineId, line.sku]));
  const time = (at: string | null | undefined) =>
    at ? formatDateTime(at) : <span className={DOC_CELL.empty}>—</span>;

  return (
    <DetailPanel flush title={L.title} count={order.shipments.length}>
      <DocumentTable caption={L.title} columns={COLUMNS} minWidth="min-w-[56rem]">
        <tbody>
          {order.shipments.map((shipment, index) => (
            <tr key={shipment.shipmentId} className={DOC_GROUP_CLASS}>
              <th scope="row" className={cn(DOC_CELL.td, "text-left font-semibold")}>
                {canOpenShipment ? (
                  <Link
                    href={ADMIN_ROUTES.shipments.detail(shipment.shipmentId)}
                    aria-label={`${L.open} ${index + 1}`}
                    className="text-accent-text hover:underline"
                  >
                    {L.lot(index + 1)}
                  </Link>
                ) : (
                  L.lot(index + 1)
                )}
              </th>
              <td className={DOC_CELL.td}>
                <StatusDot
                  domain="shipment"
                  status={ORDER_SHIPMENT_STATUS_DISPLAY[shipment.status]}
                />
                {canCloseLostShipment(order, shipment, can) && (
                  <div className="mt-2">
                    <LostShipmentClosureAction
                      target={{
                        orderId: order.orderId,
                        orderNumber: order.orderNumber,
                        shipmentId: shipment.shipmentId,
                        shipmentLabel: L.lot(index + 1),
                        version: order.version,
                      }}
                    />
                  </div>
                )}
              </td>
              <td className={cn(DOC_CELL.td, "tabular-nums")}>{time(shipment.handedOverAt)}</td>
              <td className={cn(DOC_CELL.td, "tabular-nums")}>
                {time(shipment.outcomeAt)}
                {shipment.failureReason && (
                  <span className={DOC_CELL.sub}>{failureLabel(shipment.failureReason)}</span>
                )}
              </td>
              <td className={DOC_CELL.td}>
                {shipment.lines.length > 0 && <Goods lines={shipment.lines} skuOf={skuOf} />}
              </td>
            </tr>
          ))}
        </tbody>
      </DocumentTable>
    </DetailPanel>
  );
}
