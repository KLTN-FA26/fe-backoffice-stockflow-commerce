"use client";

import Link from "next/link";

import { UI_LABELS } from "@/constants";
import { formatTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { Button } from "@/components/ui/button";

import { ParcelCode, parcelDisplayCode } from "@/components/shared/ParcelCode";

import { MONO, NUM } from "../primitives";

import type { LoadShipment } from "@/features/shipping/types";

const L = UI_LABELS.shipping.load;

/** Kiện của một lô trên chuyến: đã lên xe lúc nào; gỡ khỏi xe được trước bàn giao. */
export function ShipmentParcels({
  shipment,
  canUnscan,
  unscanning,
  onUnscan,
}: {
  shipment: LoadShipment;
  canUnscan: boolean;
  unscanning: boolean;
  onUnscan: (shipment: LoadShipment, packageId: string) => void;
}) {
  return (
    <div className="border-border-default overflow-x-auto rounded-[var(--r-sm)] border">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">{`${L.parcels} ${shipment.code}`}</caption>
        <thead className="bg-bg-subtle text-ink-secondary">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              {L.parcelCode}
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              {L.parcelWeight}
            </th>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              {L.parcelLoadedAt}
            </th>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              {L.parcelLoadedBy}
            </th>
            {canUnscan && <th scope="col" className="w-px px-3 py-2" />}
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
                {(parcel.needsReprint || parcel.needsRescan) && (
                  <span className="text-warning mt-0.5 block text-xs font-normal">
                    {parcel.needsReprint ? L.needsReprint : L.needsRescan}
                    {/* Trang chuyến không có phiên bản thùng để gọi label-reprint → đưa tới trạm đóng gói của đơn, in lại ở đó */}
                    {parcel.needsReprint && shipment.taskId && (
                      <Link
                        href={`/admin/packing/${encodeURIComponent(shipment.taskId)}`}
                        className="text-brand ml-2 font-medium underline"
                      >
                        {L.reprint}
                      </Link>
                    )}
                  </span>
                )}
              </td>
              <td className={`text-ink-primary px-3 py-2 ${NUM}`}>
                {parcel.weightKg == null ? "—" : formatNumber(parcel.weightKg)}
              </td>
              <td
                className={`px-3 py-2 tabular-nums ${parcel.loaded ? "text-ink-secondary" : "text-warning"}`}
              >
                {parcel.loaded && parcel.loadedAt ? formatTime(parcel.loadedAt) : L.notLoaded}
              </td>
              <td className="text-ink-secondary px-3 py-2">
                {parcel.loaded ? (parcel.loadedByName ?? "—") : "—"}
              </td>
              {canUnscan && (
                <td className="px-3 py-1 text-right">
                  {parcel.loaded && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={unscanning}
                      aria-label={`${L.unscanAria} ${parcelDisplayCode(parcel)}`}
                      onClick={() => onUnscan(shipment, parcel.packageId)}
                    >
                      {L.unscan}
                    </Button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
