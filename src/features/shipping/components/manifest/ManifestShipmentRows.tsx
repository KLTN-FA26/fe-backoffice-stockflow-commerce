import { formatNumber } from "@/lib/format/number";

import { MONO, NUM } from "../primitives";

import type { ManifestShipment } from "@/features/shipping/types";
import { formatPhone } from "@/lib/format";

/**
 * Mỗi lô: một dòng tổng (mã lô, đơn, người nhận, số kiện, cân nặng) rồi các kiện của lô: mã trên nhãn (LPN nhỏ), SKU + kích
 * thước, số cái, cân nặng. Không còn cột "Đã lên xe" (SPEC 04/12/2026: không quét kiện lên xe).
 */
export function ManifestShipmentRows({ shipments }: { shipments: readonly ManifestShipment[] }) {
  return (
    <>
      {shipments.map((shipment) => (
        <tbody
          key={shipment.shipmentCode}
          className="border-border-default break-inside-avoid border-t"
        >
          <tr>
            <td className="px-3 py-2 align-top">
              <div className={`text-ink-primary font-medium ${MONO}`}>{shipment.shipmentCode}</div>
              <div className={`text-ink-tertiary text-xs ${MONO}`}>
                {shipment.orderNumber ?? ""}
              </div>
            </td>
            <td className="px-3 py-2 align-top">
              <div className="text-ink-primary font-medium">{shipment.recipientName ?? "—"}</div>
              <div className={`text-ink-secondary text-xs ${MONO}`}>
                {shipment.recipientPhone ? formatPhone(shipment.recipientPhone) : ""}
              </div>
              <div className="text-ink-secondary text-xs print:whitespace-normal">
                {shipment.deliveryAddress ?? ""}
              </div>
            </td>
            <td className={`text-ink-primary px-3 py-2 align-top ${NUM}`}>
              {shipment.packageCount}
            </td>
            <td className={`text-ink-primary px-3 py-2 align-top ${NUM}`}>
              {shipment.weightKg == null ? "—" : formatNumber(shipment.weightKg)}
            </td>
          </tr>
          {shipment.packages.map((parcel) => (
            <tr key={parcel.labelCode} className="text-ink-secondary text-xs">
              <td className={`py-1 pl-6 ${MONO}`}>
                {parcel.labelBarcode ?? parcel.labelCode}
                {parcel.lpn && <span className="text-ink-tertiary ml-2">{parcel.lpn}</span>}
              </td>
              <td className="px-3 py-1">
                {[
                  parcel.sku,
                  [parcel.lengthCm, parcel.widthCm, parcel.heightCm].every((v) => v != null)
                    ? `${parcel.lengthCm} × ${parcel.widthCm} × ${parcel.heightCm} cm`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </td>
              <td className={`px-3 py-1 ${NUM}`}>{parcel.units ?? ""}</td>
              <td className={`px-3 py-1 ${NUM}`}>
                {parcel.weightKg == null ? "—" : formatNumber(parcel.weightKg)}
              </td>
            </tr>
          ))}
        </tbody>
      ))}
    </>
  );
}
