"use client";

import { AlertTriangle, Ban, Search, XCircle } from "lucide-react";

import {
  EINVOICE_ISSUED_VIA_PORTAL,
  EINVOICE_PERMISSIONS,
  EINVOICE_ROUTES,
} from "@/constants/einvoice";
import { CORRECTION_BASIS_LABELS, EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { EINVOICE_SCOPE_PERMISSIONS } from "@/constants/permissions";
import {
  ADMIN_ROUTES,
  CUSTOMER_LEGAL_PROFILE_PERMISSIONS,
  CUSTOMER_PERMISSIONS,
} from "@/constants";
import { useCan } from "@/lib/auth/components/Can";
import { formatDateTime } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { Card } from "@/components/shared/Card";

import {
  invoiceReference,
  lateIssueBadge,
  originalInvoiceReference,
  rejectionText,
  salesTodoWarnings,
  transactionWatchText,
  warningMessages,
} from "../selectors";

import { CodeLink, DateCell, EInvoiceStatusDot, InfoRow, LateBadge, TypeText } from "./primitives";
import { TaxClassAction } from "./TaxClassAction";

import type { EInvoice } from "../types";

const D = EINVOICE_LABELS.detail;
const C = EINVOICE_LABELS.columns;
const GRID = "grid grid-cols-[minmax(140px,auto)_1fr] gap-x-4 gap-y-2 text-[0.8125rem]";

function Party({ title, party }: { title: string; party: EInvoice["buyer"] }) {
  return (
    <div className="space-y-1">
      <h3 className="text-ink-primary text-[0.8125rem] font-semibold">{title}</h3>
      <dl className={GRID}>
        <InfoRow label="Tên">{party?.name ?? "—"}</InfoRow>
        <InfoRow label="Mã số thuế">
          <span className="font-mono">{party?.taxCode ?? "Thiếu"}</span>
        </InfoRow>
        <InfoRow label="Địa chỉ">{party?.address ?? "Thiếu"}</InfoRow>
        <InfoRow label="Email nhận hoá đơn">{party?.email ?? "—"}</InfoRow>
      </dl>
    </div>
  );
}

const TODO = EINVOICE_LABELS.salesTodo;

/**
 * Điều người không xử lý hoá đơn (Sale) phải bổ sung (HOP-DONG-API-1 §E8): chỉ hồ sơ pháp lý / e-mail của khách, kèm
 * liên kết tới hồ sơ — mở thẳng hộp sửa khi có quyền sửa, quay lại hoá đơn này sau khi lưu. UI-only, BE kiểm lại.
 */
function SalesTodo({ invoice }: { invoice: EInvoice }) {
  const canEditLegal = useCan(CUSTOMER_LEGAL_PROFILE_PERMISSIONS.update);
  const todo = salesTodoWarnings(invoice);
  if (todo.length === 0) return null;
  const href = canEditLegal
    ? ADMIN_ROUTES.customers.legalProfile(invoice.customerId, EINVOICE_ROUTES.detail(invoice.id))
    : ADMIN_ROUTES.customers.detail(invoice.customerId);
  return (
    <div
      role="alert"
      className="border-warning/30 bg-warning/5 space-y-2 rounded-[var(--r-sm)] border p-3 text-[0.8125rem]"
    >
      <p className="text-ink-primary font-semibold">{TODO.title}</p>
      <ul className="space-y-1">
        {todo.map((code) => (
          <li key={code} className="text-ink-primary flex gap-2">
            <AlertTriangle aria-hidden className="text-dot-warning mt-0.5 size-3.5 shrink-0" />
            {TODO[code]}
          </li>
        ))}
      </ul>
      <PermittedLink
        permission={CUSTOMER_PERMISSIONS.viewPage}
        href={href}
        className="text-accent-text font-medium hover:underline"
      >
        {TODO.openProfile}
      </PermittedLink>
    </div>
  );
}

/**
 * Thông tin chung của hoá đơn (docs 21 §3 Output): số / ký hiệu khi đã phát hành, đơn, lần giao,
 * ngày lập (= ngày giao thành công, §4.1), hạn phát hành, căn cứ điều chỉnh; cảnh báo của BE; lý do
 * bị từ chối hoặc huỷ nháp; bên bán và bên mua (chụp lại lúc lập, BR-06).
 */
export function EInvoiceInfoCard({ invoice }: { invoice: EInvoice }) {
  // Người xử lý hoá đơn (Kế toán) và người theo dõi mọi khách (Sales Manager) thấy mọi cảnh báo; Sale chỉ thấy phần mình
  // bổ sung được trên hồ sơ khách (§E8). UI-only — chỉ là cách trình bày, BE quyết định ai đọc được hoá đơn.
  const canUpdate = useCan(EINVOICE_PERMISSIONS.update);
  const readsEveryCustomer = useCan(EINVOICE_SCOPE_PERMISSIONS.allCustomers);
  const seesAllWarnings = canUpdate || readsEveryCustomer;
  const warnings = seesAllWarnings ? warningMessages(invoice) : [];
  const late = lateIssueBadge(invoice);
  const watch = transactionWatchText(invoice);
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-ink-primary font-mono text-sm font-semibold">
          {invoiceReference(invoice)}
        </h2>
        <span className="flex items-center gap-2">
          {late && <LateBadge label={late} />}
          <EInvoiceStatusDot status={invoice.status} />
        </span>
      </div>
      {warnings.length > 0 && (
        <ul
          role="alert"
          className="border-warning/30 bg-warning/5 space-y-1 rounded-[var(--r-sm)] border p-3 text-[0.8125rem]"
        >
          {warnings.map((line) => (
            <li key={line} className="text-ink-primary flex gap-2">
              <AlertTriangle aria-hidden className="text-dot-warning mt-0.5 size-3.5 shrink-0" />
              {line}
            </li>
          ))}
        </ul>
      )}
      {!seesAllWarnings && <SalesTodo invoice={invoice} />}
      {/* Demo D-8: cảnh báo bảo gán nhóm thuế → cho gán ngay ở đây (quyền product-tax-class:UPDATE) */}
      <TaxClassAction invoice={invoice} />
      {invoice.status === "REJECTED" && (
        <p className="text-danger flex gap-2 text-[0.8125rem]">
          <XCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {rejectionText(invoice)} Sửa nguyên nhân, mở lại thành nháp rồi phát hành lại.
        </p>
      )}
      {/* Audit r3 EINV-3: tra lại giao dịch đã buông — hiện cả khi hoá đơn đã mở lại / gửi lại (BE vẫn tra giao dịch cũ) */}
      {watch && (
        <p
          role={watch.tone === "warning" ? "alert" : undefined}
          className={`flex gap-2 text-[0.8125rem] ${watch.tone === "warning" ? "text-ink-primary" : "text-ink-secondary"}`}
        >
          {watch.tone === "warning" ? (
            <AlertTriangle aria-hidden className="text-dot-warning mt-0.5 size-3.5 shrink-0" />
          ) : (
            <Search aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          )}
          {watch.text}
        </p>
      )}
      {invoice.status === "VOIDED_DRAFT" && (
        <p className="text-ink-secondary flex gap-2 text-[0.8125rem]">
          <Ban aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          Đã huỷ nháp{invoice.voidedAt ? ` lúc ${formatDateTime(invoice.voidedAt)}` : ""}:{" "}
          {invoice.voidReason ?? "—"}
        </p>
      )}
      <dl className={GRID}>
        <InfoRow label={C.type}>
          <TypeText type={invoice.type} adjusted={invoice.adjusted} direction={invoice.direction} />
        </InfoRow>
        {invoice.originalEInvoiceId && (
          <InfoRow label={D.original}>
            <CodeLink href={EINVOICE_ROUTES.detail(invoice.originalEInvoiceId)}>
              {originalInvoiceReference(invoice) ?? D.viewOriginal}
            </CodeLink>
          </InfoRow>
        )}
        {invoice.correctionBasis && (
          <InfoRow label="Căn cứ">
            {CORRECTION_BASIS_LABELS[invoice.correctionBasis]}
            {invoice.correctionReason ? ` — ${invoice.correctionReason}` : ""}
          </InfoRow>
        )}
        <InfoRow label={C.order}>
          {invoice.orderNumber ? (
            <CodeLink href={ADMIN_ROUTES.orders.detail(invoice.orderId)}>
              {invoice.orderNumber}
            </CodeLink>
          ) : (
            "—"
          )}
        </InfoRow>
        {invoice.contractNumber && (
          <InfoRow label={EINVOICE_LABELS.detail.contract}>{invoice.contractNumber}</InfoRow>
        )}
        <InfoRow label={C.shipment}>
          <span className="font-mono">
            {invoice.shipmentCode ?? EINVOICE_LABELS.detail.remainderFees}
          </span>
        </InfoRow>
        <InfoRow label={C.issueDate}>
          <DateCell iso={invoice.issueDate} />
        </InfoRow>
        {!invoice.issuedAt && invoice.issueDueAt && (
          <InfoRow label={C.dueAt}>
            <span className={invoice.overdue ? "text-danger font-medium" : undefined}>
              {formatDateTime(invoice.issueDueAt)}
              {invoice.overdue ? " — quá hạn" : ""}
            </span>
          </InfoRow>
        )}
        {invoice.issuedAt && (
          <InfoRow label="Phát hành lúc">
            {formatDateTime(invoice.issuedAt)}
            {invoice.issuedVia === EINVOICE_ISSUED_VIA_PORTAL ? ` — ${D.issuedViaPortal}` : ""}
          </InfoRow>
        )}
        {invoice.deliveredOn && (
          <InfoRow label="Ngày giao">
            <DateCell iso={invoice.deliveredOn} />
          </InfoRow>
        )}
        {invoice.reversedAt && (
          <InfoRow label="Đã giảm toàn bộ lúc">
            <span className="text-danger">{formatDateTime(invoice.reversedAt)}</span>
          </InfoRow>
        )}
        {invoice.deliveryFailedAt && (
          <InfoRow label={D.deliveryFailedAt}>
            <span className="text-danger">{formatDateTime(invoice.deliveryFailedAt)}</span>
          </InfoRow>
        )}
        {invoice.taxAuthorityCode && (
          <InfoRow label="Mã cơ quan thuế">
            <span className="font-mono">{invoice.taxAuthorityCode}</span>
          </InfoRow>
        )}
        {invoice.lookupCode && (
          <InfoRow label="Mã tra cứu">
            <span className="font-mono">{invoice.lookupCode}</span>
          </InfoRow>
        )}
        {invoice.agreement && (
          <InfoRow label="Văn bản thoả thuận">
            {invoice.agreement.number} — <DateCell iso={invoice.agreement.date} />
          </InfoRow>
        )}
      </dl>
      <div className="border-border-default grid gap-4 border-t pt-3 md:grid-cols-2">
        <Party title={D.seller} party={invoice.seller} />
        <Party title={D.buyer} party={invoice.buyer} />
      </div>
    </Card>
  );
}
