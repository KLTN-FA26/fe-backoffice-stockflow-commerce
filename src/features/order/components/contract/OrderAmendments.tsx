"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as L } from "@/constants/labels-quote-amendment";

import { supplementRefusal } from "@/lib/domain/quote-supplement";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { SupplementQuoteAction } from "@/components/backoffice/SupplementQuoteAction";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { contractErrorMessage } from "../../sales-contract-mutations";

import type { ContractAmendmentState } from "../../contract-amendment";
import type { Order } from "../../types";

const MONO = "font-[family-name:var(--font-mono)] tabular-nums";

/**
 * Báo giá bổ sung của đơn (flow audit 2026-12-03 §6): các lần đơn đã được sửa (số báo giá bổ sung, bản hợp đồng, tổng trước
 * → sau) và "Lập báo giá bổ sung" khi đơn còn nháp / chờ hợp đồng và chưa ai ký — tắt kèm lý do như BE sẽ từ chối.
 */
export function OrderAmendments({
  order,
  contractStatus,
  amendment,
}: {
  order: Pick<Order, "status" | "currency" | "sourceQuoteId" | "sourceQuoteNumber">;
  contractStatus: string | null;
  amendment: ContractAmendmentState;
}) {
  const { sourceQuoteId, sourceQuoteNumber } = order;
  if (!sourceQuoteId || !sourceQuoteNumber) return null;
  const amendable = order.status === "Draft" || order.status === "Pending Contract";
  if (!amendable && amendment.amendments.length === 0) return null;
  const money = (value: number | null) =>
    value == null ? "—" : formatMoney(value, order.currency);
  return (
    <DetailPanel
      title={L.amendmentsTitle}
      count={amendment.amendments.length || undefined}
      flush
      actions={
        amendable && (
          <SupplementQuoteAction
            openSupplement={amendment.supplement}
            baseQuoteId={sourceQuoteId}
            baseQuoteNumber={sourceQuoteNumber}
            refusal={supplementRefusal({ orderStatus: order.status, contractStatus })}
            errorMessage={(error) => contractErrorMessage(error)}
            quiet
          />
        )
      }
    >
      {amendment.amendments.length > 0 ? (
        <ul className="divide-y divide-(--table-line) text-[0.8125rem]">
          {amendment.amendments.map((item) => (
            <li
              key={item.supplementQuoteId}
              className="text-ink-secondary flex items-center justify-between gap-4 px-4 py-2.5"
            >
              <Link
                href={ADMIN_ROUTES.quotes.detail(item.supplementQuoteId)}
                className={`text-accent-text hover:underline ${MONO}`}
              >
                {L.amendmentRow(item.supplementNumber, item.contractRevision)}
              </Link>
              <span className={MONO}>
                {/* BE omits the totals for a reader without payment-installments:READ: no "before → after" then. */}
                {item.totalBefore != null && item.totalAfter != null && (
                  <>
                    {money(item.totalBefore)} {L.arrow} {money(item.totalAfter)}
                    {item.appliedAt && " · "}
                  </>
                )}
                {item.appliedAt && formatDateTime(item.appliedAt)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-tertiary px-4 py-2.5 text-[0.8125rem]">{L.amendmentsNone}</p>
      )}
    </DetailPanel>
  );
}
