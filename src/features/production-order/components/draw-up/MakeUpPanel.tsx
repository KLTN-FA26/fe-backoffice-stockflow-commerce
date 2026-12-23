"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsString, useQueryStates } from "nuqs";

import { ADMIN_ROUTES, ORDER_PERMISSIONS, PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { MAKE_UP_DRAW_UP_LABELS as L, WORKSHOP_CHOICE_LABELS } from "@/constants/labels-workshop";
import { usePermissionChecker } from "@/lib/auth";

import { productionOrderErrorMessage } from "@/features/production-order/errors";
import { useDrawUpMakeUp } from "@/features/production-order/mutations";
import { useSalesOrderLines } from "@/features/production-order/queries";
import { stillLacking } from "@/features/production-order/workshop-choice";

import { Skeleton } from "@/components/shared/Skeleton";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";

import { BatchLinesTable } from "./BatchLinesTable";
import { DrawUpFooter } from "./DrawUpFooter";
import { DrawnNotice } from "./panel-parts";
import { useWorkshopChoice } from "./useWorkshopChoice";
import { WorkshopSection } from "./WorkshopSection";

import type { DrawnOrder } from "./panel-parts";

function Panel({
  cardId,
  salesOrderId,
  onClose,
}: {
  cardId: string;
  salesOrderId: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const can = usePermissionChecker();
  const choice = useWorkshopChoice({ cardId });
  const drawUp = useDrawUpMakeUp();
  const [error, setError] = useState<string | null>(null);
  const [lastDrawn, setLastDrawn] = useState<DrawnOrder | null>(null);
  const order = useSalesOrderLines(
    salesOrderId ?? "",
    salesOrderId !== null && can(ORDER_PERMISSIONS.read),
  );
  const lines = new Map((order.data?.lines ?? []).map((line) => [line.lineId, line]));
  const { query, state } = choice;
  // Mọi xưởng nêu cùng các dòng còn thiếu — lấy của xưởng đầu
  const rows = (query.data?.[0]?.lines ?? []).map((line) => ({
    orderLineId: line.orderLineId,
    sku: line.sku,
    lacking: line.lackingCartons,
  }));
  const submit = () => {
    if (!state.body) return;
    const stillShort = stillLacking(state.option, state.picked);
    setError(null);
    drawUp.mutate(
      { cardId, ...state.body },
      {
        onSuccess: (created) => {
          if (!stillShort) return router.push(ADMIN_ROUTES.productionOrders.detail(created.id));
          choice.reset();
          setLastDrawn({ id: created.id, code: created.code, stillShort });
        },
        onError: (failure) => setError(productionOrderErrorMessage(failure)),
      },
    );
  };
  return (
    <SlideOverPanel
      open
      onClose={onClose}
      size="xl"
      title={L.title}
      subtitle={
        salesOrderId && (
          <Link
            href={ADMIN_ROUTES.orders.detail(salesOrderId)}
            className="text-accent-text hover:underline"
          >
            {L.order}
          </Link>
        )
      }
      footer={
        <DrawUpFooter
          state={state}
          unitsPerCartonOf={(id) => lines.get(id)?.unitsPerCarton}
          error={error}
          pending={drawUp.isPending}
          onSubmit={submit}
          onCancel={onClose}
        />
      }
    >
      <div className="flex flex-col gap-6">
        {lastDrawn && <DrawnNotice drawn={lastDrawn} />}
        {query.isPending && <Skeleton className="h-24 w-full" />}
        {rows.length > 0 && (
          <BatchLinesTable
            rows={rows}
            withCoverage={false}
            lineOf={order.data ? (id) => lines.get(id) : undefined}
            onRefreshPreview={() => void order.refetch()}
            previewCustomerId={null}
          />
        )}
        {!!query.data?.length && rows.length === 0 && (
          <p className="text-ink-secondary text-sm">{WORKSHOP_CHOICE_LABELS.nothingShort}</p>
        )}
        <WorkshopSection choice={choice} />
      </div>
    </SlideOverPanel>
  );
}

/**
 * Lập đơn sản xuất cho phần giao bù của thẻ giao thiếu (docs 17 §4.16; BE `POST /production-orders/make-ups`), mở từ thẻ ở
 * đơn bán (`?makeUp=<thẻ>&makeUpOrder=<đơn bán>`). Kho một xưởng thì hệ thống thường đã tự lập; kho nhiều xưởng thì Điều
 * phối chọn. Cần `production-orders:CREATE` — UI-only, Backend phải re-check.
 */
export function MakeUpPanel() {
  const can = usePermissionChecker();
  const [link, setLink] = useQueryStates({ makeUp: parseAsString, makeUpOrder: parseAsString });
  if (!link.makeUp || !can(PRODUCTION_ORDER_PERMISSIONS.create)) return null;
  return (
    <Panel
      key={link.makeUp}
      cardId={link.makeUp}
      salesOrderId={link.makeUpOrder}
      onClose={() => void setLink({ makeUp: null, makeUpOrder: null })}
    />
  );
}
