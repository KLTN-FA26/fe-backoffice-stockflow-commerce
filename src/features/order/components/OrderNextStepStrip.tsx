"use client";

import { Factory } from "lucide-react";

import {
  ORDER_NEXT_STEP_STRIP_LABELS as L,
  ORDER_NEXT_STEP_ACTORS,
  ORDER_RELEASE_READINESS_LABELS,
  ORDER_STATUSES,
} from "@/constants";

import { Notice } from "@/components/shared/Notice";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { useContractAmendment } from "../contract-amendment";
import { orderNextStep } from "../next-step";
import { OrderReleaseAction } from "./OrderReleaseAction";
import { ChooseShippingWarehouseAction } from "./shipping-warehouse/ChooseShippingWarehouseAction";

import type { OrderEstimateSlot } from "../estimate-slot";
import type { Contract4Step, OrderNextStepAction } from "../next-step";
import type { SalesContract } from "../sales-contract-schemas";
import type { Order } from "../types";
import type { PermissionCode } from "@/lib/auth";

const [DRAFT_ORDER_STATUS] = ORDER_STATUSES;

interface OrderNextStepStripProps {
  order: Order;
  can: (code: PermissionCode) => boolean;
  /** Lệnh "Xuất kho" có trong thao tác được phép của đơn (`allowedOrderActions`). */
  canRelease: boolean;
  estimateSlot?: OrderEstimateSlot;
  /** Hợp đồng của đơn (cùng query với khối Hợp đồng) — đơn nháp đã có hợp đồng nháp thì bước là gửi, không phải lập. */
  contract?:
    | (Contract4Step &
        Partial<Pick<SalesContract, "openSupplement" | "contentStaleSince" | "contentMismatches">>)
    | null;
  contractLoading?: boolean;
}

/**
 * Dải "Việc tiếp theo" DUY NHẤT dưới đầu trang đơn (L3, GIAO-DIEN §4.2): ai làm bước kế tiếp + nút của bước đó cho người
 * làm được (Sale "Chọn kho xuất", Điều phối "Lập đơn sản xuất", Kho "Xuất kho đợt N"). Người khác thấy đang chờ ai; Quản
 * lý kho thấy lý do thay cho nút khi chưa tới bước của kho (L2). Không có bước nào → không vẽ gì.
 */
export function OrderNextStepStrip({
  order,
  can,
  canRelease,
  estimateSlot,
  contract,
  contractLoading = false,
}: OrderNextStepStripProps) {
  // Flow audit 2026-12-03 §6.4: báo giá bổ sung mở / hợp đồng lệch đơn đã sửa → bước không phải "gửi hợp đồng".
  const amendment = useContractAmendment(order, contract);
  const step = orderNextStep(
    order,
    can,
    canRelease,
    contract && {
      ...contract,
      amendment: {
        supplementNumber: amendment.supplement?.quoteNumber ?? null,
        stale: amendment.mismatches.length > 0,
      },
    },
  );
  if (order.status === DRAFT_ORDER_STATUS && contractLoading) return null;
  if (!step) return null;
  const actor = ORDER_NEXT_STEP_ACTORS[step.actor];
  return (
    <Notice tone="info" className="mb-5 [&>div]:flex-1">
      <section
        aria-label={L.title}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
      >
        <p>
          <span className="sr-only">{L.title}: </span>
          <span className="font-semibold">{actor}:</span>{" "}
          {step.action?.kind === "anchor" ? (
            <a href={step.action.href} className="text-accent-text font-medium hover:underline">
              {step.text} <span aria-hidden="true">↓</span>
            </a>
          ) : (
            step.text
          )}
        </p>
        {step.action && step.action.kind !== "anchor" && (
          <div className="shrink-0">
            <StepAction action={step.action} order={order} can={can} estimateSlot={estimateSlot} />
          </div>
        )}
      </section>
    </Notice>
  );
}

function StepAction({
  action,
  order,
  can,
  estimateSlot,
}: {
  action: Exclude<OrderNextStepAction, { kind: "anchor" }>;
  order: Order;
  can: (code: PermissionCode) => boolean;
  estimateSlot?: OrderEstimateSlot;
}) {
  switch (action.kind) {
    case "choose-warehouse":
      return <ChooseShippingWarehouseAction order={order} hasChosen={false} />;
    case "draw-up":
      return <ActionTrigger icon={Factory} label={L.drawUp.button} href={action.href} />;
    case "release":
      return (
        <OrderReleaseAction
          order={order}
          can={can}
          estimateSlot={estimateSlot}
          label={ORDER_RELEASE_READINESS_LABELS.button(action.seq)}
          blockedReason={action.enabled ? null : action.reason}
        />
      );
  }
}
