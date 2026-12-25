"use client";

import { ADMIN_ROUTES, PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CodeText } from "@/components/shared/CodeText";
import { ProfileFact, ProfileFrame } from "@/components/shared/ObjectPage";

import { LOT_TRACE_LABELS } from "../labels";
import { originText, receivingWarehouseText, unitsText } from "../selectors";

import type { Lot } from "../types";

const D = LOT_TRACE_LABELS.detail;

/**
 * Khung hồ sơ của lô: hàng trên là nguồn gốc (BR-22: lô = mã Đơn sản xuất; `UNTRACED` = chưa truy được nguồn gốc), hàng
 * dưới là bốn số lượng. Mã lô và SKU ở đầu trang.
 */
export function LotSummaryPanel({ lot }: { lot: Lot }) {
  const origin = originText(lot);
  return (
    <ProfileFrame label={D.summary}>
      <ProfileFact label={LOT_TRACE_LABELS.columns.origin} span={lot.receivedAt ? 2 : 3}>
        {lot.origin === "PRODUCTION_ORDER" && lot.productionOrderId ? (
          <PermittedLink
            permission={PRODUCTION_ORDER_PERMISSIONS.viewPage}
            href={ADMIN_ROUTES.productionOrders.detail(lot.productionOrderId)}
            className="text-accent-text hover:underline"
          >
            <CodeText>{origin}</CodeText>
          </PermittedLink>
        ) : (
          origin
        )}
      </ProfileFact>
      <ProfileFact label={D.receivingWarehouse}>{receivingWarehouseText(lot)}</ProfileFact>
      {lot.receivedAt && (
        <ProfileFact label={D.receivedAt}>{formatDate(lot.receivedAt)}</ProfileFact>
      )}
      <ProfileFact label={D.received}>{unitsText(lot.receivedQuantity)}</ProfileFact>
      <ProfileFact label={D.onHand}>{unitsText(lot.onHand)}</ProfileFact>
      <ProfileFact label={D.available}>{unitsText(lot.available)}</ProfileFact>
      <ProfileFact label={D.held}>{unitsText(lot.held)}</ProfileFact>
    </ProfileFrame>
  );
}
