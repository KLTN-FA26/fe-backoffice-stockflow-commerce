"use client";

import {
  STOCK_PACKAGE_PERMISSIONS,
  WAREHOUSE_LOCATION_LABELS as L,
  WAREHOUSE_MAP_LIMITS as LIMITS,
} from "@/constants";
import { useCan } from "@/lib/auth";

import { useLocationCartons, useLocationSummary } from "@/features/warehouse-map/queries";

import { Skeleton } from "@/components/ui/skeleton";

import { BinLabel } from "../../map/BinLabel";
import { Beam, Upright } from "../../map/rack-parts";

import type { ReactNode } from "react";
import type { LocationCarton } from "@/features/warehouse-map/api-cartons";
import type { LocationRow } from "@/features/warehouse-map/location-list-selectors";

const D = L.detail;

/** Một kiện trong khoang: nắp + băng keo dán giữa, tem nhỏ ghi LPN, SKU, số cái còn / danh nghĩa. */
function CartonBox({ carton }: { carton: LocationCarton }) {
  return (
    <li
      title={`${carton.lpn} — ${carton.sku}`}
      className="border-border-strong bg-bg-surface relative flex h-24 w-44 flex-col justify-end overflow-hidden rounded-[3px] border p-1.5 shadow-(--sh-sm)"
    >
      <span
        aria-hidden
        className="bg-bg-muted border-border-default absolute inset-x-0 top-0 h-2.5 border-b"
      />
      <span
        aria-hidden
        className="bg-bg-muted border-border-default absolute top-0 left-1/2 h-full w-5 -translate-x-1/2 border-x"
      />
      <span className="border-border-default bg-bg-surface relative flex flex-col gap-px rounded-[2px] border px-1.5 py-1 text-[0.6875rem] leading-tight">
        <span className="font-[family-name:var(--font-mono)] text-[0.625rem] font-semibold tracking-tight whitespace-nowrap">
          {carton.lpn}
        </span>
        <span className="text-ink-secondary truncate font-mono text-[0.625rem]">{carton.sku}</span>
        {carton.onHand !== null && carton.onHand !== undefined && (
          <span className="text-ink-tertiary tabular-nums">
            {carton.nominalQty === null || carton.nominalQty === undefined
              ? D.cartonOnHand(carton.onHand)
              : D.cartonQty(carton.onHand, carton.nominalQty)}
          </span>
        )}
      </span>
    </li>
  );
}

/**
 * Khoang hàng — hình ô kệ thật ở đầu trang chi tiết vị trí: hai cột đứng, dầm trên / dầm dưới, các thùng LPN đang nằm
 * trong vị trí xếp từ sàn khoang lên, tem vị trí (QR + Code 128) dán trên mặt dầm dưới như nhãn ngoài kho. Vẽ tối đa
 * `LIMITS.bayCartonsShown` kiện, còn lại gom "+N thùng"; hàng lẻ (chưa đóng thùng) ghi số cái. Không đọc được hàng (thiếu
 * quyền / kho không được gán) → khoang ghi lý do, không gọi API. Nguồn sự thật tồn là tồn theo vị trí (BR-05).
 */
export function LocationBay({ row, enabled }: { row: LocationRow; enabled: boolean }) {
  const canRead = useCan(STOCK_PACKAGE_PERMISSIONS.read) && enabled;
  const cartons = useLocationCartons(row.locationCode, canRead);
  const summary = useLocationSummary(row.locationCode, canRead);
  const items = cartons.data?.items ?? [];
  const shown = items.slice(0, LIMITS.bayCartonsShown);
  const more = (cartons.data?.total ?? 0) - shown.length;
  const loose = summary.data?.reduce((sum, line) => sum + line.looseUnits, 0) ?? 0;
  const empty = cartons.data?.total === 0 && loose === 0;

  let inside: ReactNode;
  if (!canRead)
    inside = <p className="text-ink-tertiary m-auto text-xs">{D.contentsNoPermission}</p>;
  else if (cartons.isPending)
    inside = Array.from({ length: 3 }, (_, index) => (
      <Skeleton key={index} className="h-24 w-44 rounded-[3px]" />
    ));
  else if (empty)
    inside = (
      <p className="text-ink-tertiary border-border-strong m-auto rounded-[var(--r-sm)] border border-dashed px-4 py-2 text-[0.8125rem]">
        {row.putawayTarget ? D.bayEmptyPutaway : D.bayEmpty}
      </p>
    );
  else
    inside = (
      <ul className="m-0 flex list-none flex-wrap content-end items-end gap-2 p-0">
        {shown.map((carton) => (
          <CartonBox key={carton.lpn} carton={carton} />
        ))}
        {more > 0 && (
          <li className="text-ink-secondary self-center px-2 text-[0.8125rem] tabular-nums">
            {D.bayMore(more)}
          </li>
        )}
        {loose > 0 && (
          <li className="text-ink-secondary border-border-strong self-end rounded-[3px] border border-dashed px-2 py-1 text-xs tabular-nums">
            {D.bayLoose(loose)}
          </li>
        )}
      </ul>
    );

  return (
    <section aria-label={D.bay(row.locationCode)}>
      <div className="relative">
        <Upright className="left-0" />
        <Upright className="right-0" />
        <Beam className="mt-0" />
        <div className="bg-bg-subtle mx-3.5 flex min-h-56 items-end px-5 pt-5 pb-3">{inside}</div>
        {/* Dầm dưới + tem vị trí dán trên mặt dầm */}
        <div className="relative flex justify-center pb-1">
          <div className="absolute inset-x-0 top-3">
            <Beam className="mt-0" />
          </div>
          <div className="relative z-20 w-[17rem]">
            <BinLabel code={row.locationCode} effectiveStatus={row.status} usable={row.usable} />
          </div>
        </div>
      </div>
      {/* Chân kệ: tấm đế dưới hai cột + vạch sàn */}
      <div aria-hidden className="relative h-2">
        <div className="bg-ink-primary absolute top-0 -left-1 h-1.5 w-[22px] rounded-[1px]" />
        <div className="bg-ink-primary absolute top-0 -right-1 h-1.5 w-[22px] rounded-[1px]" />
        <div className="bg-border-strong absolute inset-x-[-0.5rem] bottom-0 h-px" />
      </div>
    </section>
  );
}
