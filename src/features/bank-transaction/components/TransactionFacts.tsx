"use client";

import { BANK_TRANSACTION_LABELS } from "@/constants/bank-transaction";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { PAYMENT_REFUND_PERMISSIONS } from "@/constants/permissions";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { MONO } from "./primitives";
import { TransactionCustomer } from "./TransactionCustomer";

import type { BankTransaction } from "../types";

const DASH = "—";
const L = BANK_TRANSACTION_LABELS;
const F = BANK_TRANSACTION_LABELS.facts;

/**
 * Every fact the bank sent, each with its label (K2). While the transaction waits its content and the customer read out of
 * it stand on top of the page (`TransferCluePanel`); once money is recorded the customer is the receipt's ("Ghi vào").
 */
export function TransactionFacts({ transaction: t }: { transaction: BankTransaction }) {
  const waiting = t.status === "NEEDS_REVIEW";
  const recorded = t.status === "APPLIED" && t.direction !== "OUT";
  return (
    <DetailPanel title={F.title}>
      <FactGrid columns={recorded ? 4 : 3}>
        <Fact label={F.amount}>{formatMoney(t.amount, t.currency)}</Fact>
        {t.balanceAfter != null && (
          <Fact label={L.direction.balanceAfter}>{formatMoney(t.balanceAfter, t.currency)}</Fact>
        )}
        <Fact label={F.time}>{t.transactionAt ? formatDateTime(t.transactionAt) : DASH}</Fact>
        <Fact label={F.account} mono>
          {t.accountNumber ?? DASH}
        </Fact>
        <Fact label={L.sepay.providerId} mono>
          {t.providerTransactionId ?? DASH}
        </Fact>
        <Fact label={F.reference} mono>
          {t.bankReference ?? DASH}
        </Fact>
        <Fact label={L.sepay.gateway}>{t.gateway ?? DASH}</Fact>
        {/* Only a transfer that carried one of our codes has it */}
        {t.paymentCode && (
          <Fact label={F.paymentCode} mono>
            {t.paymentCode}
          </Fact>
        )}
        <Fact label={F.receivedAt}>{formatDateTime(t.receivedAt)}</Fact>
        {!waiting && !recorded && (t.customerName || t.customerCode) && (
          <Fact label={L.clue.customer}>
            <TransactionCustomer transaction={t} />
          </Fact>
        )}
      </FactGrid>
      {!waiting && (
        <p className={`${MONO} text-ink-primary mt-4 text-[0.8125rem] break-words`}>
          <span className="text-ink-tertiary font-sans">{L.clue.content}: </span>
          {t.content ?? DASH}
        </p>
      )}
    </DetailPanel>
  );
}

/** Who dealt with it and why: a transaction left out, and outgoing money matched to a refund (it has no receipt). */
export function TransactionResult({ transaction: t }: { transaction: BankTransaction }) {
  const handledAt = t.reviewedAt ?? t.decidedAt;
  if (t.status !== "IGNORED" && !(t.status === "APPLIED" && t.direction === "OUT")) return null;
  return (
    <DetailPanel title={F.result}>
      <FactGrid>
        {t.refundRecordId && (
          <Fact label={L.direction.refund}>
            <span className={`${MONO} block font-normal`}>{t.bankReference ?? DASH}</span>
            <PermittedLink
              permission={PAYMENT_REFUND_PERMISSIONS.viewPage}
              href={PAYMENT_ROUTES.refunds.list}
              className="text-accent-text text-[0.8125rem] hover:underline"
              fallback={null}
            >
              {L.direction.refundOpen}
            </PermittedLink>
          </Fact>
        )}
        <Fact label={F.handledBy}>{t.automatic ? L.automatic : (t.reviewedByName ?? DASH)}</Fact>
        <Fact label={F.handledAt}>{handledAt ? formatDateTime(handledAt) : DASH}</Fact>
        {t.ignoreReason && <Fact label={F.ignoreReason}>{t.ignoreReason}</Fact>}
      </FactGrid>
    </DetailPanel>
  );
}
