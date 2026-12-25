"use client";

import { EINVOICE_ISSUED_VIA_PORTAL, EINVOICE_ROUTES } from "@/constants/einvoice";
import { CORRECTION_BASIS_LABELS, EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { ADMIN_ROUTES, SHIPMENT_PERMISSIONS } from "@/constants";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { EmailText } from "@/components/shared/EmailText";
import { FACT_CODE_CLASS } from "@/components/shared/fact-classes";
import { ProfileFact, ProfileFrame, rowFillSpans } from "@/components/shared/ObjectPage";

import { originalInvoiceReference } from "../selectors";

import { CodeLink, InfoRow, TypeText } from "./primitives";

import type { ReactNode } from "react";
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
        <InfoRow label="Email nhận hoá đơn">
          {party?.email ? <EmailText email={party.email} /> : "—"}
        </InfoRow>
      </dl>
    </div>
  );
}

const code = (value: string) => <span className={FACT_CODE_CLASS}>{value}</span>;
const problem = (at: string) => <span className="text-danger">{formatDateTime(at)}</span>;

/** Lô giao của hoá đơn: mở lô khi có quyền xem lô; hoá đơn phần phí còn lại không có lô. */
function shipmentFact({ shipmentCode, shipmentId }: EInvoice): ReactNode {
  if (!shipmentCode) return D.remainderFees;
  if (!shipmentId) return code(shipmentCode);
  return (
    <PermittedLink
      permission={SHIPMENT_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.shipments.detail(shipmentId)}
      className="text-accent-text font-mono font-medium hover:underline"
      plainClassName={FACT_CODE_CLASS}
    >
      {shipmentCode}
    </PermittedLink>
  );
}

/** Các ô của khung hồ sơ theo thứ tự đọc; ô không có giá trị thì bỏ. */
function invoiceFacts(invoice: EInvoice): [string, ReactNode][] {
  const { agreement } = invoice;
  const facts: [string, ReactNode][] = [
    [
      C.type,
      <TypeText
        key="type"
        type={invoice.type}
        adjusted={invoice.adjusted}
        direction={invoice.direction}
      />,
    ],
    [
      D.original,
      invoice.originalEInvoiceId && (
        <CodeLink href={EINVOICE_ROUTES.detail(invoice.originalEInvoiceId)}>
          {originalInvoiceReference(invoice) ?? D.viewOriginal}
        </CodeLink>
      ),
    ],
    [
      D.basis,
      invoice.correctionBasis &&
        `${CORRECTION_BASIS_LABELS[invoice.correctionBasis]}${invoice.correctionReason ? `: ${invoice.correctionReason}` : ""}`,
    ],
    [
      C.order,
      invoice.orderNumber && (
        <CodeLink href={ADMIN_ROUTES.orders.payment(invoice.orderId)}>
          {invoice.orderNumber}
        </CodeLink>
      ),
    ],
    [
      D.contract,
      invoice.contractNumber && (
        <CodeLink href={ADMIN_ROUTES.orders.contract(invoice.orderId)}>
          {invoice.contractNumber}
        </CodeLink>
      ),
    ],
    [C.shipment, shipmentFact(invoice)],
    [C.issueDate, invoice.issueDate && formatDate(invoice.issueDate)],
    [
      C.dueAt,
      !invoice.issuedAt && invoice.issueDueAt && (
        <span className={invoice.overdue ? "text-danger" : undefined}>
          {formatDateTime(invoice.issueDueAt)}
          {invoice.overdue ? `, ${D.pastDue}` : ""}
        </span>
      ),
    ],
    [
      D.issuedAt,
      invoice.issuedAt &&
        `${formatDateTime(invoice.issuedAt)}${invoice.issuedVia === EINVOICE_ISSUED_VIA_PORTAL ? `. ${D.issuedViaPortal}` : ""}`,
    ],
    [D.deliveredOn, invoice.deliveredOn && formatDate(invoice.deliveredOn)],
    [D.reversedAt, invoice.reversedAt && problem(invoice.reversedAt)],
    [D.deliveryFailedAt, invoice.deliveryFailedAt && problem(invoice.deliveryFailedAt)],
    [D.taxAuthorityCode, invoice.taxAuthorityCode && code(invoice.taxAuthorityCode)],
    [D.lookupCode, invoice.lookupCode && code(invoice.lookupCode)],
    [
      D.agreement,
      agreement && `${agreement.number}${agreement.date ? `, ${formatDate(agreement.date)}` : ""}`,
    ],
  ];
  return facts.filter(([, value]) => value);
}

/**
 * Khung hồ sơ của hoá đơn (docs 21 §3 Output): đơn, lần giao, ngày lập (= ngày giao thành công, §4.1), hạn phát hành, căn
 * cứ điều chỉnh; bên bán và bên mua ở chân khung (chụp lại lúc lập, BR-06). Số hoá đơn và trạng thái ở đầu trang, cảnh báo
 * ở `EInvoiceNotices`.
 */
export function EInvoiceInfoCard({ invoice }: { invoice: EInvoice }) {
  const facts = invoiceFacts(invoice);
  const spans = rowFillSpans(facts.length);
  return (
    <ProfileFrame
      label={D.general}
      footer={
        <div className="grid gap-4 md:grid-cols-2">
          <Party title={D.seller} party={invoice.seller} />
          <Party title={D.buyer} party={invoice.buyer} />
        </div>
      }
    >
      {facts.map(([label, value], index) => (
        <ProfileFact key={label} label={label} span={spans[index]}>
          {value}
        </ProfileFact>
      ))}
    </ProfileFrame>
  );
}
