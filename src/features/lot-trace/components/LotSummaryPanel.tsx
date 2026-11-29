"use client";

import { ADMIN_ROUTES, PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { LOT_TRACE_LABELS } from "../labels";
import { originText, unitsText } from "../selectors";

import type { Lot } from "../types";

const D = LOT_TRACE_LABELS.detail;

/** Nguồn gốc + số lượng của lô (BR-22: lô = mã Đơn sản xuất; `UNTRACED` = chưa truy được nguồn gốc). */
export function LotSummaryPanel({ lot }: { lot: Lot }) {
  const origin = originText(lot);
  return (
    <DetailPanel title={D.summary}>
      <FactGrid>
        <Fact label={LOT_TRACE_LABELS.columns.origin}>
          {lot.origin === "PRODUCTION_ORDER" && lot.productionOrderId ? (
            <PermittedLink
              permission={PRODUCTION_ORDER_PERMISSIONS.viewPage}
              href={ADMIN_ROUTES.productionOrders.detail(lot.productionOrderId)}
              className="text-accent-text hover:underline"
            >
              {origin}
            </PermittedLink>
          ) : (
            origin
          )}
        </Fact>
        <Fact label={LOT_TRACE_LABELS.columns.sku} mono>
          {lot.sku ?? "—"}
        </Fact>
        <Fact label={D.receivingWarehouse}>{lot.receivingWarehouseName ?? "—"}</Fact>
        <Fact label={D.receivedAt}>
          {lot.firstReceivedAt ? formatDate(lot.firstReceivedAt) : "—"}
        </Fact>
        <Fact label={D.received}>{unitsText(lot.received)}</Fact>
        <Fact label={D.onHand}>{unitsText(lot.onHand)}</Fact>
        <Fact label={D.available}>{unitsText(lot.available)}</Fact>
        <Fact label={D.held}>{unitsText(lot.held)}</Fact>
      </FactGrid>
    </DetailPanel>
  );
}
