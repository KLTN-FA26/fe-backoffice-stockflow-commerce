"use client";

import { supplementRefusal } from "@/lib/domain/quote-supplement";

import { SupplementQuoteAction } from "@/components/backoffice/SupplementQuoteAction";

import { useContractAmendment } from "../../contract-amendment";
import { contractErrorMessage } from "../../sales-contract-mutations";

import type { Order } from "../../types";
import type { ContractWork } from "./useContractWork";

/**
 * "Lập báo giá bổ sung" in the order's menu (flow audit 2026-12-03 §6.1), or the one already open: something done now and
 * then to an order whose contract nobody has signed, so it takes no panel of the page. Shown when `takesSupplement`.
 */
export function OrderSupplementAction({
  order,
  work,
}: {
  order: Pick<
    Order,
    "status" | "sourceQuoteId" | "sourceQuoteNumber" | "amendments" | "openSupplement"
  >;
  work: Pick<ContractWork, "contract" | "live">;
}) {
  const { supplement } = useContractAmendment(order, work.contract);
  if (!order.sourceQuoteId || !order.sourceQuoteNumber) return null;
  return (
    <SupplementQuoteAction
      asMenuItem
      openSupplement={supplement}
      baseQuoteId={order.sourceQuoteId}
      baseQuoteNumber={order.sourceQuoteNumber}
      refusal={supplementRefusal({
        orderStatus: order.status,
        contractStatus: work.live?.status ?? null,
      })}
      errorMessage={(error) => contractErrorMessage(error)}
    />
  );
}
