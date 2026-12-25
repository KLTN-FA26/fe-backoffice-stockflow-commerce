"use client";

import { Factory } from "lucide-react";

import { ORDER_NEXT_STEP_STRIP_LABELS as L, ORDER_RELEASE_READINESS_LABELS } from "@/constants";

import { ActionTrigger } from "@/components/shared/ObjectActions";

import { OrderReleaseAction } from "./OrderReleaseAction";
import { ChooseShippingWarehouseAction } from "./shipping-warehouse/ChooseShippingWarehouseAction";

import type { PermissionCode } from "@/lib/auth";
import type { OrderEstimateSlot } from "../estimate-slot";
import type { OrderNextStepAction as NextStepAction } from "../next-step";
import type { Order } from "../types";

/** The button of the order's next step, for whoever may take it (`orderNextStep` already checked the permission). */
export function OrderNextStepAction({
  action,
  order,
  can,
  estimateSlot,
}: {
  action: Exclude<NextStepAction, { kind: "anchor" }>;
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
