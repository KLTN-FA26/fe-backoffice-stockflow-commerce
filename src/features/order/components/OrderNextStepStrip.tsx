"use client";

import { Factory } from "lucide-react";

import {
  ORDER_NEXT_STEP_ACTORS,
  ORDER_NEXT_STEP_STRIP_LABELS as L,
  ORDER_RELEASE_READINESS_LABELS,
} from "@/constants";
import { NextStepNotice } from "@/components/shared/NextStepNotice";
import { ActionTrigger } from "@/components/shared/ObjectActions";

import { orderNextStep } from "../next-step";

import { OrderReleaseAction } from "./OrderReleaseAction";
import { ChooseShippingWarehouseAction } from "./shipping-warehouse/ChooseShippingWarehouseAction";

import type { PermissionCode } from "@/lib/auth";
import type { OrderEstimateSlot } from "../estimate-slot";
import type { OrderNextStepAction } from "../next-step";
import type { Order } from "../types";

interface OrderNextStepStripProps {
  order: Order;
  can: (code: PermissionCode) => boolean;
  /** Lệnh "Xuất kho" có trong thao tác được phép của đơn (`allowedOrderActions`). */
  canRelease: boolean;
  estimateSlot?: OrderEstimateSlot;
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
}: OrderNextStepStripProps) {
  const step = orderNextStep(order, can, canRelease);
  if (!step) return null;
  const actor = ORDER_NEXT_STEP_ACTORS[step.actor];
  return (
    <NextStepNotice
      title={L.title}
      actor={actor}
      text={
        step.action?.kind === "anchor" ? (
          <a href={step.action.href} className="text-accent-text font-medium hover:underline">
            {step.text} <span aria-hidden="true">↓</span>
          </a>
        ) : (
          step.text
        )
      }
      action={
        step.action && step.action.kind !== "anchor" ? (
          <StepAction action={step.action} order={order} can={can} estimateSlot={estimateSlot} />
        ) : undefined
      }
    />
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
