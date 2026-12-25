"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  PACK_SHIPMENT_STATUS_DISPLAY,
  SHIPMENT_PERMISSIONS,
  UI_LABELS,
} from "@/constants";
import { useCan } from "@/lib/auth";
import { formatDateTime } from "@/lib/format/date";
import { StatusDot } from "@/components/shared/StatusDot";
import { CELL } from "@/components/shared/column-helpers";

import { LINK, MONO, Section } from "../primitives";

import type { CartonCheckSession } from "@/features/fulfillment/carton-check-types";

const L = UI_LABELS.cartonCheck.shipments;
const TH = "px-3 py-2 font-semibold";
const TD = "px-3 py-2 text-[0.8125rem]";

/**
 * Shipment do bước hoàn tất tạo ra (`Ready to Dispatch` → bàn giao ở màn Xếp xe & bàn giao). Mỗi lần giao một phần
 * thêm một shipment; ghi chú giao một phần hiện khi rê chuột.
 */
export function ShipmentsSection({ session }: { session: CartonCheckSession }) {
  // WF-04 #9: mã lô giao dẫn tới chi tiết lô (cần fulfillment-shipments:READ — thiếu thì chỉ hiện chữ).
  // UI-only — Backend phải re-check (GET /fulfillment/shipments/{id})
  const canOpenShipment = useCan(SHIPMENT_PERMISSIONS.read);
  if (session.shipments.length === 0) return null;
  return (
    <Section bare title={L.title} description={L.description}>
      <div className="border-border-default bg-bg-surface overflow-x-auto rounded-[var(--r-sm)] border">
        <table className="w-full">
          <caption className="sr-only">{L.title}</caption>
          <thead className="text-ink-primary bg-bg-subtle border-border-default border-b text-left text-xs">
            <tr>
              <th scope="col" className={`${TH} text-left`}>
                {L.code}
              </th>
              <th scope="col" className={`${TH} text-left`}>
                {L.status}
              </th>
              <th scope="col" className={`${TH} text-right`}>
                {L.cartons}
              </th>
              <th scope="col" className={`${TH} text-left`}>
                {L.readyAt}
              </th>
            </tr>
          </thead>
          <tbody>
            {session.shipments.map((shipment) => (
              <tr
                key={shipment.shipmentId}
                className="border-border-default border-b last:border-b-0"
              >
                <td className={`${TD} text-ink-primary ${MONO}`}>
                  {canOpenShipment ? (
                    <Link
                      href={ADMIN_ROUTES.shipments.detail(shipment.shipmentId)}
                      className={LINK}
                    >
                      {shipment.code}
                    </Link>
                  ) : (
                    shipment.code
                  )}
                  {shipment.partial && (
                    <span
                      className="text-warning-ink ml-2 text-xs font-normal"
                      title={shipment.partialNote ?? undefined}
                    >
                      {L.partial}
                    </span>
                  )}
                </td>
                <td className={TD}>
                  <StatusDot
                    domain="shipment"
                    status={PACK_SHIPMENT_STATUS_DISPLAY[shipment.status]}
                  />
                </td>
                <td className={`${TD} text-right ${CELL.number}`}>{shipment.packageCount}</td>
                <td className={`${TD} text-ink-secondary tabular-nums`}>
                  {shipment.readyAt ? formatDateTime(shipment.readyAt) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
