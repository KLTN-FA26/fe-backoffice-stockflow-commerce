"use client";

import Link from "next/link";

import { PRODUCTION_PLATE_LABELS as P } from "@/constants/labels-plate-set";
import { ADMIN_ROUTES, PLATE_SET_PERMISSIONS } from "@/constants";
import {
  PLATE_SET_DISPLAY_STATUS_LABELS,
  PLATE_SET_DISPLAY_STATUS_TONES,
} from "@/constants/plate-set";
import { useCan } from "@/lib/auth/components/Can";
import { formatDate } from "@/lib/format";

import { CELL, EmptyCell, ToneDot } from "@/components/shared/column-helpers";
import { StatusTag } from "@/components/shared/StatusTag";

import type { ProductionOrderLine } from "@/features/production-order/types";

/**
 * Khuôn của một dòng Đơn sản xuất (BE `lines[].plate`, `plateHolderDiffers`): trạng thái, xưởng giữ, hạn giữ; "Khác nơi
 * giữ" khi khuôn ở xưởng khác xưởng của đơn, và đơn còn in (`printed` false: đơn đã xong thì khuôn đi đâu không còn là
 * việc của nó); "Xưởng khác đang in" khi xưởng khác còn cần khuôn (`plateInUseElsewhere`, chỉ cảnh báo). Người đọc được bộ khuôn thì trạng thái là link sang bộ.
 */
export function LinePlateChip({
  line,
  printed = false,
}: {
  line: Pick<ProductionOrderLine, "plate" | "plateHolderDiffers" | "plateInUseElsewhere">;
  printed?: boolean;
}) {
  const canOpen = useCan(PLATE_SET_PERMISSIONS.read);
  const plate = line.plate;
  if (!plate) return <EmptyCell />;
  const status = plate.status === "IN_USE" && plate.expired ? "EXPIRED" : plate.status;
  const tag = (
    <ToneDot
      tone={PLATE_SET_DISPLAY_STATUS_TONES[status]}
      label={PLATE_SET_DISPLAY_STATUS_LABELS[status]}
    />
  );
  return (
    <span className="flex flex-col items-start gap-0.5">
      <span className="flex flex-wrap items-center gap-1">
        {canOpen ? (
          <Link href={ADMIN_ROUTES.plateSets.detail(plate.setId)} className="hover:underline">
            {tag}
          </Link>
        ) : (
          tag
        )}
        {line.plateHolderDiffers && !printed && (
          <StatusTag tone="warning">{P.holderDiffers}</StatusTag>
        )}
        {line.plateInUseElsewhere && <StatusTag tone="warning">{P.inUseElsewhere}</StatusTag>}
      </span>
      {(plate.holderName || plate.keepUntil) && (
        <span className={CELL.sub}>
          {[plate.holderName, plate.keepUntil ? P.keepUntil(formatDate(plate.keepUntil)) : null]
            .filter(Boolean)
            .join(" · ")}
        </span>
      )}
    </span>
  );
}
