import { CustomerName } from "@/components/backoffice/CustomerName";

import { MONO } from "./primitives";

import type { BankTransaction } from "../types";

/** The customer of a transaction, with the customer code beside the name when both are known. */
export function TransactionCustomer({ transaction: t }: { transaction: BankTransaction }) {
  return (
    <span>
      <CustomerName id={t.customerId} name={t.customerName} code={t.customerCode} />
      {t.customerName && t.customerCode && (
        <span className={`${MONO} text-ink-tertiary font-normal`}> · {t.customerCode}</span>
      )}
    </span>
  );
}
