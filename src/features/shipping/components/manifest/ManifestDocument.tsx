"use client";

import { cn } from "cn";

import { UI_LABELS } from "@/constants";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { InfoItem, MONO } from "../primitives";
import { ManifestShipmentRows } from "./ManifestShipmentRows";
import { ManifestVehicleInfo, ManifestVehicleNote } from "./ManifestVehicleInfo";

import type { Manifest } from "@/features/shipping/types";

const M = UI_LABELS.shipping.manifest;
const F = UI_LABELS.shipping.field;
const TH = "px-3 py-2 font-medium whitespace-nowrap";

function SignatureBox({ title, name }: { title: string; name?: string | null }) {
  return (
    <div className="border-border-default flex min-h-36 flex-col rounded-[var(--r-sm)] border p-3 text-center">
      <div className="text-ink-primary text-[0.8125rem] font-semibold">{title}</div>
      <div className="text-ink-tertiary text-xs">({M.signNote})</div>
      <div className="text-ink-primary mt-auto text-[0.8125rem] font-medium">{name ?? ""}</div>
    </div>
  );
}

/**
 * Biên bản bàn giao của xe (docs 09 §3 "Biên bản bàn giao", §4.2 bước 8): kho, hãng, xe, mã vận đơn, từng lô với người nhận /
 * kiện, tổng, và ô ký (không thu hộ khi giao — BR-08). Bản để in là PDF từ máy chủ ("Tải PDF"), không còn `window.print()` và
 * không còn bản nháp thiếu kiện (SPEC 04/12/2026).
 */
export function ManifestDocument({ manifest }: { manifest: Manifest }) {
  return (
    <article className="border-border-default bg-bg-surface space-y-4 rounded-[var(--card-radius)] border p-[var(--card-pad)]">
      <header className="text-center">
        <h2 className="text-ink-primary text-lg font-semibold">{M.docTitle}</h2>
        <p className={`text-ink-secondary text-[0.8125rem] ${MONO}`}>
          {M.loadPrefix} {manifest.loadCode}
        </p>
        <ManifestVehicleNote />
      </header>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <InfoItem label={M.warehouse} value={manifest.warehouseName ?? "—"} />
        <InfoItem label={M.warehouseAddress} value={manifest.warehouseAddress ?? "—"} />
        <InfoItem
          label={F.carrier}
          value={
            manifest.carrierName
              ? `${manifest.carrierCode ?? ""} ${manifest.carrierName}`.trim()
              : "—"
          }
        />
        <InfoItem
          label={M.carrierContact}
          value={
            [manifest.carrierContactName, manifest.carrierContactPhone]
              .filter(Boolean)
              .join(" · ") || "—"
          }
        />
        <InfoItem label={F.vehiclePlate} value={manifest.vehiclePlate ?? "—"} mono />
        <InfoItem
          label={F.driverName}
          value={[manifest.driverName, manifest.driverPhone].filter(Boolean).join(" · ") || "—"}
        />
        <InfoItem
          label={M.handedOverAt}
          value={manifest.dispatchedAt ? formatDateTime(manifest.dispatchedAt) : M.handedOverBlank}
        />
        <ManifestVehicleInfo manifest={manifest} />
      </div>
      <div className="border-border-default overflow-x-auto rounded-[var(--r-sm)] border">
        <table className="w-full text-[0.8125rem]">
          <caption className="sr-only">{`${M.shipment} ${manifest.loadCode}`}</caption>
          <thead className="bg-bg-subtle text-ink-secondary">
            <tr>
              <th scope="col" className={cn(TH, "text-left")}>
                {M.shipment}
              </th>
              <th scope="col" className={cn(TH, "text-left")}>
                {M.recipient}
              </th>
              <th scope="col" className={cn(TH, "text-right")}>
                {M.packages}
              </th>
              <th scope="col" className={cn(TH, "text-right")}>
                {M.weight}
              </th>
            </tr>
          </thead>
          <ManifestShipmentRows shipments={manifest.shipments} />
        </table>
      </div>
      {/* In: tổng kết + ghi chú + ô ký là một khối không tách trang */}
      <div className="break-inside-avoid space-y-4">
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[0.8125rem]">
          {[
            [M.totalShipments, String(manifest.shipmentCount)],
            [M.totalPackages, String(manifest.packageCount)],
            [M.totalWeight, `${formatNumber(manifest.totalWeightKg ?? 0)} ${F.weightUnit}`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-ink-secondary inline">{label} </dt>
              <dd className={cn("text-ink-primary inline font-semibold", MONO)}>{value}</dd>
            </div>
          ))}
        </dl>
        {manifest.handoverNote && (
          <p className="text-ink-secondary text-[0.8125rem]">
            {M.note} {manifest.handoverNote}
          </p>
        )}
        {manifest.signatureRef && (
          <p className="text-ink-secondary text-[0.8125rem]">
            {M.signatureRef} <span className={MONO}>{manifest.signatureRef}</span>
          </p>
        )}
        <div className="grid grid-cols-2 gap-4 pt-2">
          <SignatureBox title={M.warehouseSign} name={manifest.dispatchedByName} />
          <SignatureBox title={M.carrierSign} name={manifest.carrierRepresentative} />
        </div>
      </div>
    </article>
  );
}
