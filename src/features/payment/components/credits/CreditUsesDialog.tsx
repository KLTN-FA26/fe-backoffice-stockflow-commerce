"use client";

import { CUSTOMER_CREDIT_LABELS } from "@/constants/labels-payment-credit";
import { PAYMENT_RECEIPT_PERMISSIONS, PAYMENT_ROUTES } from "@/constants/payment";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { useCustomerCredit } from "../../credit-queries";
import { creditErrorMessage } from "../../credit-errors";
import { creditUseTitle } from "../../credit-selectors";
import { CodeLink, MoneyCell } from "../primitives";

import type { CustomerCredit } from "../../types";

const U = CUSTOMER_CREDIT_LABELS.uses;

function UsesList({ credit }: { credit: CustomerCredit }) {
  const uses = credit.uses ?? [];
  return (
    <div className="space-y-2 text-[0.8125rem]">
      {credit.refundedAt && (
        <p className="text-ink-secondary">
          {U.refundedNote(formatDate(credit.refundedAt), credit.refundedByName ?? null)}
        </p>
      )}
      {uses.length === 0 ? (
        <p className="text-ink-tertiary">{U.empty}</p>
      ) : (
        <ul className="divide-y divide-(--table-line)">
          {uses.map((use) => (
            <li key={use.receiptId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="text-ink-primary min-w-0 flex-1">
                <span className="font-mono">{use.orderNumber}</span>
                {" · "}
                {creditUseTitle(use)}
                <span className="text-ink-tertiary block text-xs">
                  {`${U.recordedAt} ${formatDateTime(use.recordedAt)} · `}
                  {use.receiptStatus === "VOIDED" && use.voidedAt
                    ? U.voided(formatDate(use.voidedAt))
                    : U.recorded}
                </span>
              </span>
              <MoneyCell amount={use.amount} currency={credit.currency} />
              <CodeLink
                href={PAYMENT_ROUTES.receipts.detail(use.receiptId)}
                permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
              >
                {U.viewReceipt}
              </CodeLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UsesBody({
  creditId,
  code,
  onClose,
}: {
  creditId: string;
  code: string;
  onClose: () => void;
}) {
  const credit = useCustomerCredit(creditId);
  return (
    <FormDialogBody
      title={U.title(code)}
      submitLabel={U.close}
      canSubmit
      hideCancel
      isPending={false}
      error={credit.isError ? creditErrorMessage(credit.error) : null}
      onSubmit={onClose}
      onCancel={onClose}
    >
      {credit.data ? (
        <UsesList credit={credit.data} />
      ) : (
        !credit.isError && <p className="text-ink-tertiary text-[0.8125rem]">{U.loading}</p>
      )}
    </FormDialogBody>
  );
}

/**
 * Các lần dùng một khoản trừ (`GET /customer-credits/{id}` → `uses`): đơn, đợt được trả, số tiền, phiếu đối trừ còn hiệu lực
 * hay đã huỷ (huỷ thì đã khôi phục vào khoản trừ — docs 15 §4.4 bước 13a). Chỉ đọc.
 */
export function CreditUsesDialog({
  credit,
  onClose,
}: {
  credit: Pick<CustomerCredit, "creditId" | "code"> | null;
  onClose: () => void;
}) {
  return (
    <FormDialog
      open={credit !== null}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-[640px]"
    >
      {credit && <UsesBody creditId={credit.creditId} code={credit.code} onClose={onClose} />}
    </FormDialog>
  );
}
