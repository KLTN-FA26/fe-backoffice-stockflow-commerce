"use client";

import { HandCoins, Undo2 } from "lucide-react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYABLE_LABELS as P } from "@/constants/labels-payment-credit";
import { formatDateTime } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Button } from "@/components/ui/button";

import { payableChoiceLabel, payableSourceLabel } from "../../credit-selectors";
import { MoneyFact } from "../primitives";

import type { PayableAction } from "../../credit-lifecycle";
import type { CustomerPayable } from "../../types";

const META = "text-ink-tertiary text-xs";

/**
 * Một số tiền phải trả khách: nguồn (huỷ đơn, bớt, chấm dứt ca, phí giao lại đã huỷ — GT-44…), số tiền, lựa chọn của khách
 * (ai ghi, lúc nào) và thao tác được phép (`allowedPayableActions`) — "Ghi lựa chọn của khách" hoặc "Khách đổi ý". Số đã
 * huỷ (huỷ bớt trước 14/12/2026) gạch ngang. Nguồn từ ca giao thất bại có link mở ca (`failureCaseId`, P8 §L2).
 */
export function PayableItem({
  payable,
  currency,
  refunded,
  actions,
  onRecordChoice,
  onChangeMind,
}: {
  payable: CustomerPayable;
  currency: string;
  /** Nothing is left to hand back on this order. */
  refunded: boolean;
  actions: readonly PayableAction[];
  onRecordChoice: () => void;
  onChangeMind: () => void;
}) {
  const by = [
    payable.choiceSource ? P.choiceBy[payable.choiceSource] : null,
    payable.chosenByName,
    payable.chosenAt ? formatDateTime(payable.chosenAt) : null,
  ].filter(Boolean);
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-1 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-ink-primary flex flex-wrap items-baseline gap-x-3">
          <span className="font-medium">{payableSourceLabel(payable)}</span>
          <span className={payable.cancelled ? "line-through" : undefined}>
            <MoneyFact amount={payable.amount} currency={currency} />
          </span>
          {payable.failureCaseId && (
            <PermittedLink
              permission={ORDER_PERMISSIONS.read}
              href={ADMIN_ROUTES.orders.deliveryFailureCases(payable.orderId)}
              className="text-accent-text text-xs hover:underline"
              fallback={null}
            >
              {P.openFailureCase}
            </PermittedLink>
          )}
        </p>
        {payable.cancelled ? (
          <p className={META}>{P.cancelled}</p>
        ) : (
          <p className="text-ink-secondary text-xs">
            {payableChoiceLabel(payable, currency, refunded)}
            {by.length > 0 && <span className="text-ink-tertiary"> · {by.join(" · ")}</span>}
          </p>
        )}
      </div>
      {actions.includes("recordChoice") && (
        <Button type="button" size="sm" variant="outline" onClick={onRecordChoice}>
          <HandCoins className="size-3.5" aria-hidden="true" /> {P.recordChoice}
        </Button>
      )}
      {actions.includes("changeMind") && (
        <Button type="button" size="sm" variant="outline" onClick={onChangeMind}>
          <Undo2 className="size-3.5" aria-hidden="true" /> {P.changeMind}
        </Button>
      )}
    </li>
  );
}
