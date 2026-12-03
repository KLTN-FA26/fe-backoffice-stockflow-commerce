"use client";

import { cn } from "cn";

import { INVENTORY_LABELS } from "@/constants/inventory";

import { StatusDot } from "@/components/shared/StatusDot";

import { useCartonLookupDetail } from "../carton-queries";
import { packageStatusDisplay } from "./cartons/carton-cells";

const MONO = "font-[family-name:var(--font-mono)]";
const L = INVENTORY_LABELS;

/** Thông tin thùng đã chọn ở ô LPN — để người nhập thấy đúng thùng (hàng, lô, vị trí, trạng thái) trước khi gửi. */
export function AdjustmentLpnPreview({ lpn }: { lpn: string }) {
  const detail = useCartonLookupDetail(lpn || null, Boolean(lpn));
  const carton = detail.data;
  return (
    <>
      {lpn && detail.isLoading && <p className="text-ink-tertiary text-xs">{L.lpnLoading}</p>}
      {lpn && detail.isError && <p className="text-ink-secondary text-xs">{L.lpnNotFound(lpn)}</p>}
      {carton && (
        // Thẻ xem trước thùng đã chọn: tên hàng + trạng thái một hàng, dưới là bảng 2 cột nhãn / giá trị thẳng hàng
        <div
          role="group"
          aria-label={L.lpnInfo}
          className="border-border-default bg-bg-subtle space-y-2.5 rounded-(--field-radius) border p-3"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-ink-primary min-w-0 text-sm font-medium">
              {carton.variantName ?? carton.productName ?? carton.sku}
            </p>
            <StatusDot domain="stock" status={packageStatusDisplay(carton.status)} />
          </div>
          <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1 text-[0.8125rem]">
            {(
              [
                [L.sku, carton.sku],
                [L.lot, carton.lotNumber],
                [
                  L.location,
                  [carton.warehouseCode, carton.locationCode].filter(Boolean).join(" / "),
                ],
              ] as const
            )
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-ink-tertiary">{label}</dt>
                  <dd
                    className={cn(MONO, "text-ink-primary min-w-0 truncate tabular-nums")}
                    title={value ?? undefined}
                  >
                    {value}
                  </dd>
                </div>
              ))}
          </dl>
        </div>
      )}
    </>
  );
}
