"use client";

import Link from "next/link";

import { UI_LABELS } from "@/constants";
import { reprintHref } from "@/features/shipping/handover-pack";
import { formatNumber } from "@/lib/format/number";

import { ParcelCode } from "@/components/shared/ParcelCode";
import { CELL } from "@/components/shared/column-helpers";

import { MONO } from "../primitives";

import type { LoadShipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.load;

/** Kiện của một lô trên chuyến: mã, cân nặng, và cờ "Cần in lại nhãn" (SPEC 04/12/2026: không còn quét lên xe). */
export function ShipmentParcels({ shipment }: { shipment: LoadShipment }) {
  return (
    <div className="border-border-default overflow-x-auto rounded-[var(--r-sm)] border">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">{`${L.parcels} ${shipment.code}`}</caption>
        <thead className="text-ink-primary bg-bg-subtle text-left text-xs">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-semibold">
              {L.parcelCode}
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              {L.parcelWeight}
            </th>
          </tr>
        </thead>
        <tbody>
          {shipment.packages.map((parcel) => (
            <tr key={parcel.packageId} className="border-border-default border-t">
              <td className={`text-ink-primary px-3 py-2 font-medium ${MONO}`}>
                <ParcelCode
                  lpn={parcel.lpn}
                  labelCode={parcel.labelCode}
                  labelBarcode={parcel.labelBarcode}
                />
                {parcel.needsReprint && (
                  <span className="text-warning-ink mt-0.5 block font-sans text-xs font-normal">
                    {L.needsReprint}
                    {/* Trang chuyến không có phiên bản thùng để gọi label-reprint → đưa tới trạm đóng gói của đơn, in lại ở đó */}
                    {shipment.taskId && (
                      <Link
                        href={reprintHref(shipment.taskId)}
                        className="text-accent-text ml-2 font-medium hover:underline"
                      >
                        {L.reprint}
                      </Link>
                    )}
                  </span>
                )}
              </td>
              <td className={`px-3 py-2 text-right ${CELL.number}`}>
                {parcel.weightKg == null ? "—" : formatNumber(parcel.weightKg)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
