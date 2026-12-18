"use client";

import { useState } from "react";
import { Calculator, Check, Undo2, X } from "lucide-react";

import { ROUTE_CHANGE_LABELS as C } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";
import { usePermissionChecker } from "@/lib/auth";
import { useAuthStore } from "@/lib/auth/auth-store";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { pricingErrorMessage } from "../../errors";
import { routeChangeActions } from "../../lifecycle";
import {
  useApproveRouteChange,
  useRejectRouteChange,
  useWithdrawRouteChange,
} from "../../route-change-mutations";
import { CostRouteChangeDialog } from "./CostRouteChangeDialog";

import type { RouteChangeActionId } from "../../lifecycle";
import type { RouteChange } from "../../types";

const ICONS = { cost: Calculator, approve: Check, reject: X, withdraw: Undo2 } as const;

/** Tính giá (Kế toán), duyệt / từ chối (QLKD, không tự duyệt việc mình xin hay tính), rút (Điều phối). */
export function RouteChangeActions({ change }: { change: RouteChange }) {
  const can = usePermissionChecker();
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const [open, setOpen] = useState<RouteChangeActionId | null>(null);
  const approve = useApproveRouteChange();
  const reject = useRejectRouteChange();
  const withdraw = useWithdrawRouteChange();
  const actions = routeChangeActions(change, can, userId, C.samePerson);
  const close = () => setOpen(null);
  const [primary, ...rest] = actions.map((action) => (
    <ActionTrigger
      key={action.id}
      icon={ICONS[action.id]}
      label={C.actions[action.id]}
      disabled={!action.enabled}
      title={action.hint}
      danger={action.id === "reject"}
      onClick={() => setOpen(action.id)}
    />
  ));
  const decide = open === "approve" ? approve : open === "reject" ? reject : withdraw;
  const needsReason = open === "reject" || open === "withdraw";
  const copy =
    open === "approve"
      ? [C.dialogs.approveTitle, C.dialogs.approveDescription]
      : open === "reject"
        ? [C.dialogs.rejectTitle, C.dialogs.rejectDescription]
        : [C.dialogs.withdrawTitle, C.dialogs.withdrawDescription];
  return (
    <>
      {primary && (
        <ObjectActions split primary={primary} hasMenu={rest.length > 0} menuLabel={C.pageTitle}>
          {rest}
        </ObjectActions>
      )}
      {open === "cost" && <CostRouteChangeDialog change={change} onClose={close} />}
      <ConfirmDialog
        open={open === "approve" || open === "reject" || open === "withdraw"}
        onOpenChange={(next) => !next && !decide.isPending && close()}
        title={copy[0]}
        description={copy[1]}
        variant={open === "approve" ? "default" : "danger"}
        requireReason={needsReason}
        reasonMaxLength={PRICING_REQUEST_LIMITS.reasonMax}
        closeOnConfirm={false}
        loading={decide.isPending}
        error={decide.isError ? pricingErrorMessage(decide.error) : null}
        onConfirm={(reason = "") => {
          const input = { id: change.id, version: change.version, reason: reason.trim() };
          if (open === "approve") approve.mutate(input, { onSuccess: close });
          else if (open === "reject") reject.mutate(input, { onSuccess: close });
          else withdraw.mutate(input, { onSuccess: close });
        }}
      />
    </>
  );
}
