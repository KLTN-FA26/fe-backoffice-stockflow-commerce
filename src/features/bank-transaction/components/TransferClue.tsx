"use client";

import { BANK_TRANSACTION_LABELS } from "@/constants/bank-transaction";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { ConfirmFacts } from "@/components/shared/ConfirmDetails";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { MONO } from "./primitives";
import { TransactionCustomer } from "./TransactionCustomer";

import type { BankTransaction } from "../types";

const L = BANK_TRANSACTION_LABELS.clue;

/** The dialog dims the page: what the transfer says is repeated on top of it, in text that can be selected and copied. */
export function TransferClue({ transaction: t }: { transaction: BankTransaction }) {
  return (
    <ConfirmFacts
      facts={[
        [BANK_TRANSACTION_LABELS.amountChip, formatMoney(t.amount, t.currency)],
        [
          L.content,
          t.content && (
            <span key="content" className={`${MONO} break-words`}>
              {t.content}
            </span>
          ),
        ],
        [L.time, t.transactionAt && formatDateTime(t.transactionAt)],
        [
          L.reference,
          t.bankReference && (
            <span key="reference" className={MONO}>
              {t.bankReference}
            </span>
          ),
        ],
      ]}
    />
  );
}

/**
 * On top of a transaction that waits: the words of the transfer are what tells whose money it is, with the customer the
 * system read out of them. The bank's own codes follow further down.
 */
export function TransferCluePanel({ transaction: t }: { transaction: BankTransaction }) {
  return (
    <DetailPanel title={L.title}>
      {t.content ? (
        <p className={`${MONO} text-ink-primary text-sm break-words`}>{t.content}</p>
      ) : (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.none}</p>
      )}
      {(t.customerName || t.customerCode) && (
        <p className="mt-2 flex flex-wrap gap-x-1.5 text-[0.8125rem]">
          <span className="text-ink-secondary">{L.customer}:</span>
          <TransactionCustomer transaction={t} />
        </p>
      )}
    </DetailPanel>
  );
}
