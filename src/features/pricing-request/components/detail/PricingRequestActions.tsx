"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, FileText } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { PRICING_REQUEST_LABELS as L } from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";
import { toast } from "@/components/shared/Toast";

import { pricingErrorMessage } from "../../errors";
import { useCancelPricingRequest, useDrawQuote, useReturnRouting } from "../../mutations";
import { AskRouteChangeDialog } from "../route-change/AskRouteChangeDialog";
import { DIALOG_ACTIONS, LINK_ACTIONS } from "./action-triggers";

import type { ReactNode } from "react";
import type { PricingRequest, PricingRequestAction } from "../../types";
import type { PricingDialog } from "./action-triggers";

type Dialog = PricingDialog | null;

/**
 * Thao tác theo `pricingRequestActions` (trạng thái ∩ quyền ∩ `actions` của BE): việc đầu là nút chính, còn lại trong
 * "▾". Lập báo giá chuyển thẳng sang màn sửa báo giá; nhập giá vốn mở màn của Kế toán (lane giá vốn).
 */
export function PricingRequestActions({
  request,
  actions,
}: {
  request: PricingRequest;
  actions: readonly PricingRequestAction[];
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const draw = useDrawQuote();
  const cancel = useCancelPricingRequest();
  const returnRouting = useReturnRouting();
  const close = () => setDialog(null);
  const drawTrigger = (
    <ActionTrigger
      key="DRAW_QUOTE"
      icon={FilePlus2}
      label={L.actions.drawQuote}
      loading={draw.isPending}
      onClick={() =>
        draw.mutate(request.id, {
          onSuccess: (quote) => {
            toast.success(L.toasts.quoteDrawn(quote.quoteNumber));
            router.push(ADMIN_ROUTES.quotes.edit(quote.id));
          },
          onError: (error) => toast.error(pricingErrorMessage(error)),
        })
      }
    />
  );
  const triggerOf = (action: PricingRequestAction): ReactNode => {
    if (action === "DRAW_QUOTE") return drawTrigger;
    const link = LINK_ACTIONS[action];
    if (link)
      return (
        <ActionTrigger
          key={action}
          icon={link.icon}
          label={link.label}
          href={link.href(request.id)}
        />
      );
    const open = DIALOG_ACTIONS[action];
    return open ? (
      <ActionTrigger
        key={action}
        icon={open.icon}
        label={open.label}
        danger={open.danger}
        onClick={() => setDialog(open.dialog)}
      />
    ) : null;
  };
  const buttons = actions.map(triggerOf).filter(Boolean);
  if (request.quote && !actions.includes("DRAW_QUOTE"))
    buttons.push(
      <ActionTrigger
        key="quote"
        icon={FileText}
        label={L.actions.openQuote}
        href={ADMIN_ROUTES.quotes.detail(request.quote.id)}
      />,
    );
  const [primary, ...rest] = buttons;
  const ending = dialog === "cancel" ? cancel : returnRouting;

  return (
    <>
      {primary && (
        <ObjectActions split primary={primary} hasMenu={rest.length > 0} menuLabel={L.actions.more}>
          {rest}
        </ObjectActions>
      )}
      <ConfirmDialog
        open={dialog === "cancel" || dialog === "returnRouting"}
        onOpenChange={(open) => !open && !ending.isPending && close()}
        title={dialog === "cancel" ? L.dialogs.cancelTitle : L.dialogs.returnTitle}
        description={
          dialog === "cancel" ? L.dialogs.cancelDescription : L.dialogs.returnDescription
        }
        requireReason
        reasonLabel={L.dialogs.reason}
        reasonMaxLength={PRICING_REQUEST_LIMITS.reasonMax}
        closeOnConfirm={false}
        loading={ending.isPending}
        error={ending.isError ? pricingErrorMessage(ending.error) : null}
        onConfirm={(reason = "") =>
          ending.mutate(
            { id: request.id, version: request.version, reason: reason.trim() },
            { onSuccess: close },
          )
        }
      />
      {dialog === "askRouteChange" && <AskRouteChangeDialog request={request} onClose={close} />}
    </>
  );
}
