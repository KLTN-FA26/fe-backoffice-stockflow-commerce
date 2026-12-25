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
import { DIALOG_ACTIONS, LINK_ACTIONS } from "./action-triggers";

import type { ReactNode } from "react";
import type { PricingRequest, PricingRequestAction } from "../../types";
import type { PricingDialog } from "./action-triggers";

type Dialog = PricingDialog | null;

/** The actions that are the reader's next step on the request, whichever role reads it. */
const LEAD_ACTIONS = ["DRAW_QUOTE", "CONFIRM_FEASIBILITY", "ENTER_COSTS", "quote"] as const;

/**
 * Thao tác theo `pricingRequestActions` (trạng thái ∩ quyền ∩ `actions` của BE): việc đầu là nút chính, còn lại trong
 * "▾". Lập báo giá chuyển thẳng sang màn sửa báo giá; nhập giá vốn mở màn của Kế toán (lane giá vốn).
 */
export function PricingRequestActions({
  request,
  actions,
  chat,
}: {
  request: PricingRequest;
  actions: readonly PricingRequestAction[];
  /** "Mở chat" of the request's project, first in the menu: absent when this reader may not open it. */
  chat?: ReactNode;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  // The dialog last opened: it keeps its title, text and mutation while the dialog fades out, or a closing cancel
  // would read "Trả lại Sales?" for a moment.
  const [shown, setShown] = useState<PricingDialog>("cancel");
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
        onClick={() => {
          setShown(open.dialog);
          setDialog(open.dialog);
        }}
      />
    ) : null;
  };
  const entries: [string, ReactNode][] = actions.flatMap((action) => {
    const node = triggerOf(action);
    return node ? [[action, node] as [string, ReactNode]] : [];
  });
  if (request.quote && !actions.includes("DRAW_QUOTE"))
    entries.push([
      "quote",
      <ActionTrigger
        key="quote"
        icon={FileText}
        label={L.actions.openQuote}
        href={ADMIN_ROUTES.quotes.detail(request.quote.id)}
      />,
    ]);
  // One primary, and only for the step this reader takes now: a revision is the primary only once the request came
  // back; the other actions (cancel, give back, revise while it waits) stay in the menu.
  const leads = new Set<string>(LEAD_ACTIONS);
  if (request.status === "RETURNED") leads.add("REVISE");
  const lead = entries.find(([key]) => leads.has(key));
  const primary = lead?.[1];
  const rest = entries.filter((entry) => entry !== lead).map(([, node]) => node);
  const hasMenu = rest.length > 0 || !!chat;
  const ending = shown === "cancel" ? cancel : returnRouting;

  return (
    <>
      {(primary || hasMenu) && (
        <ObjectActions split primary={primary} hasMenu={hasMenu} menuLabel={L.actions.more}>
          {chat}
          {rest}
        </ObjectActions>
      )}
      <ConfirmDialog
        open={dialog === "cancel" || dialog === "returnRouting"}
        onOpenChange={(open) => !open && !ending.isPending && close()}
        title={shown === "cancel" ? L.dialogs.cancelTitle : L.dialogs.returnTitle}
        description={shown === "cancel" ? L.dialogs.cancelDescription : L.dialogs.returnDescription}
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
    </>
  );
}
