"use client";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { BANK_TRANSACTION_LABELS } from "@/constants/bank-transaction";
import {
  PAYMENT_INSTALLMENT_PERMISSIONS,
  PAYMENT_RECEIPT_PERMISSIONS,
  PAYMENT_ROUTES,
} from "@/constants/payment";
import { formatDateTime } from "@/lib/format/date";
import { shortInstallmentName } from "@/lib/format/installment-name";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";

import { MONO } from "./primitives";

import type { BankTransaction } from "../types";

const L = BANK_TRANSACTION_LABELS.postedTo;
const DASH = "—";
const LINK = "text-accent-text hover:underline";
type Match = BankTransaction["matchedInstallments"][number];

/** Đợt → chi tiết đợt; hợp đồng, đơn → trang đơn. Người không mở được trang đích thấy chữ thường (AUTH-8). */
function InstallmentLink({ match }: { match: Match }) {
  return (
    <PermittedLink
      permission={PAYMENT_INSTALLMENT_PERMISSIONS.viewPage}
      href={PAYMENT_ROUTES.installments.detail(match.installmentId)}
      className={LINK}
    >
      {L.installmentLabel(
        match.installmentSeq,
        match.installmentName && shortInstallmentName(match.installmentName),
      )}
    </PermittedLink>
  );
}

function ContractLink({ match }: { match: Match }) {
  if (!match.contractNumber) return <>{DASH}</>;
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.orders.contract(match.orderId)}
      className={`${MONO} ${LINK}`}
      plainClassName={MONO}
    >
      {match.contractNumber}
    </PermittedLink>
  );
}

function OrderLink({ match }: { match: Match }) {
  if (!match.orderNumber) return <>{DASH}</>;
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.orders.payment(match.orderId)}
      className={`${MONO} ${LINK}`}
      plainClassName={MONO}
    >
      {match.orderNumber}
    </PermittedLink>
  );
}

/**
 * "Ghi vào" của một giao dịch đã ghi (K2): khách, phiếu thu (SỐ phiếu, không phải mã ngân hàng), đợt / hợp đồng / đơn
 * tiền đã vào và ai ghi, lúc nào. Một phiếu thu có thể chia nhiều đợt (kế toán gán tay): một đợt → ba ô; nhiều đợt →
 * danh sách ngắn, mỗi dòng một đợt. Bấm sang được từng chứng từ.
 */
export function BankEvidence({ transaction: t }: { transaction: BankTransaction }) {
  // Tiền ra khớp hoàn tiền không có phiếu thu hay đợt: kết quả của nó ở khối "Kết quả" của chi tiết
  if (t.status !== "APPLIED" || t.direction === "OUT") return null;
  const matches = t.matchedInstallments;
  const single = matches.length === 1 ? matches[0] : undefined;
  return (
    <DetailPanel title={L.title}>
      <FactGrid columns={3}>
        <Fact label={L.customer}>
          {t.customerId ? (
            <CustomerName id={t.customerId} name={t.customerName} code={t.customerCode} />
          ) : (
            DASH
          )}
        </Fact>
        <Fact label={L.receipt} mono>
          {/* BE trước K2 chưa gửi số phiếu: dùng mã tham chiếu phiếu như trước, không bao giờ id */}
          {t.receiptId && (t.receiptNumber ?? t.receiptReference) ? (
            <PermittedLink
              permission={PAYMENT_RECEIPT_PERMISSIONS.viewPage}
              href={PAYMENT_ROUTES.receipts.detail(t.receiptId)}
              className={LINK}
            >
              {t.receiptNumber ?? t.receiptReference}
            </PermittedLink>
          ) : (
            DASH
          )}
        </Fact>
        {single && (
          <>
            <Fact label={L.installment}>
              <InstallmentLink match={single} />
            </Fact>
            <Fact label={L.contract}>
              <ContractLink match={single} />
            </Fact>
            <Fact label={L.order}>
              <OrderLink match={single} />
            </Fact>
          </>
        )}
        <Fact label={L.recordedBy}>
          {t.automatic ? BANK_TRANSACTION_LABELS.automatic : (t.reviewedByName ?? DASH)}
          {(t.reviewedAt ?? t.decidedAt) && (
            <span className="text-ink-tertiary block text-xs font-normal tabular-nums">
              {formatDateTime(t.reviewedAt ?? t.decidedAt ?? "")}
            </span>
          )}
        </Fact>
      </FactGrid>
      {matches.length > 1 && (
        <ul aria-label={L.installment} className="mt-4 divide-y divide-(--table-line) text-sm">
          {matches.map((match) => (
            <li key={match.installmentId} className="flex items-center gap-6 py-2">
              <InstallmentLink match={match} />
              <ContractLink match={match} />
              <OrderLink match={match} />
            </li>
          ))}
        </ul>
      )}
    </DetailPanel>
  );
}
