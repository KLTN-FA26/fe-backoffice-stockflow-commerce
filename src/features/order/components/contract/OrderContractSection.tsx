"use client";

import { ORDER_FINANCE_LABELS } from "@/constants";
import { ORDER_CONTRACT_LABELS } from "@/constants/labels-order-contract";

import { useContractAmendment } from "../../contract-amendment";
import { isPastContract } from "../../selectors";
import { CancelledContractNotice } from "./CancelledContractNotice";
import { ContractHistorySection } from "./ContractHistory";
import { ContractLoadState } from "./ContractLoadState";
import { ContractPanel } from "./ContractPanel";
import { LiveContract } from "./LiveContract";
import { OrderAmendments } from "./OrderAmendments";

import type { ReactNode } from "react";
import type { PermissionCode } from "@/lib/auth/me-permissions";
import type { Order } from "../../types";
import type { ContractWork } from "./useContractWork";

/**
 * Tab "Hợp đồng & thanh toán" của chi tiết đơn (WF-02 pha B, docs 14 §4.3 bước 11–16). Before there is a contract it says
 * so in one line: the button that draws one up is the main action of the order's header (`ContractStartAction`), not a
 * second one down here. `#contract` is a place on the page only once there is a contract to read, so an order just made
 * from a quote opens at its top.
 */
export function OrderContractSection({
  order,
  can,
  work,
  children,
}: {
  order: Order;
  can: (code: PermissionCode) => boolean;
  /** The contract and the work on it, held by the page (`useContractWork`). */
  work: ContractWork;
  /** Payment, invoices and completion of the order (`settlement-slot.ts`). */
  children?: ReactNode;
}) {
  const { canRead, query, contract, live } = work;
  const amendment = useContractAmendment(order, contract);
  // bo-18: no installment, invoice or completion before a signed contract — one line, not a block of "chưa có"
  const notYet = !isPastContract(order.status) && (
    <p className="text-ink-tertiary text-[0.8125rem]">
      {ORDER_FINANCE_LABELS.settlementBeforeContract}
    </p>
  );
  if (!canRead)
    return (
      <>
        {notYet}
        {children}
      </>
    );
  if (live && query.isSuccess)
    return (
      <LiveContract
        key={live.id}
        order={order}
        can={can}
        work={work}
        live={live}
        amendment={amendment}
      >
        {children}
      </LiveContract>
    );
  return (
    <section
      id={query.isError ? "contract" : undefined}
      aria-labelledby="contract-title"
      className="scroll-mt-20 space-y-5"
    >
      <ContractPanel
        notices={
          query.isSuccess ? (
            <>
              <div className="space-y-1">
                <p className="text-ink-secondary text-sm">{ORDER_CONTRACT_LABELS.section.none}</p>
                {notYet}
              </div>
              <CancelledContractNotice orderId={order.orderId} />
            </>
          ) : (
            <ContractLoadState
              error={query.isError ? query.error : null}
              onRetry={() => void query.refetch()}
            />
          )
        }
      />
      {children}
      <OrderAmendments order={order} />
      {query.isSuccess && <ContractHistorySection orderId={order.orderId} live={null} />}
    </section>
  );
}
