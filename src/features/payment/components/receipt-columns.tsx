"use client";

import { Fragment } from "react";

import { ADMIN_ROUTES, ORDER_PERMISSIONS } from "@/constants";
import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { PAYMENT_ROUTES } from "@/constants/payment";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";

import { receiptReferenceLabel } from "../credit-selectors";
import { installmentName, isAutomaticReceipt } from "../selectors";

import {
  AutomaticReceiptBadge,
  CodeLink,
  DateCell,
  MoneyCell,
  OffsetReceiptBadge,
  ReceiptStatusDot,
} from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { PaymentReceipt } from "../types";

const C = PAYMENT_LABELS.columns;

/** Cột có thể sắp xếp theo BE (`PaymentReceiptService.SORT`). */
export const RECEIPT_SORTABLE = new Set(["receivedOn", "recordedAt", "amount"]);

/** Thứ tự cột; mã tham chiếu (link chi tiết) khoá (data-table-mode-a §4.2). */
export const RECEIPT_COLUMN_KEYS = [
  "reference",
  "status",
  "customer",
  "installments",
  "receivedOn",
  "amount",
  "recordedAt",
] as const;
export type ReceiptColumn = (typeof RECEIPT_COLUMN_KEYS)[number];
export const RECEIPT_LOCKED_COLUMNS: readonly ReceiptColumn[] = ["reference"];
/**
 * bo-24: "Hợp đồng · Đợt" thay cột đếm số dòng (đã ẩn vì BE danh sách không kèm đợt). BE PR #497 kèm hợp đồng / đơn / đợt
 * trên `lines[]` của danh sách; BE cũ thì trang không có cột này (`receiptLinesNamed`).
 */
export const RECEIPT_DEFAULT_COLUMNS: readonly ReceiptColumn[] = RECEIPT_COLUMN_KEYS;

/** Có dòng nào của trang mang số hợp đồng không — không có (BE trước PR #497) thì bỏ cột "Hợp đồng · Đợt". */
export function receiptLinesNamed(rows: readonly PaymentReceipt[] | undefined): boolean {
  return (rows ?? []).some((row) => row.lines.some((line) => !!line.contractNumber));
}
export const RECEIPT_COLUMN_LABELS: Record<ReceiptColumn, string> = {
  reference: C.reference,
  customer: C.customer,
  installments: PAYMENT_LABELS.receipts.installmentsColumn,
  receivedOn: C.receivedOn,
  amount: C.amount,
  recordedAt: C.recordedAt,
  status: C.status,
};

export const RECEIPT_COLUMNS: ColumnDef<PaymentReceipt>[] = moneyTableColumns(
  [
    {
      key: "reference",
      header: C.reference,
      cell: (row) => (
        <span className="inline-flex items-center gap-2">
          <CodeLink href={PAYMENT_ROUTES.receipts.detail(row.receiptId)}>
            {receiptReferenceLabel(row)}
          </CodeLink>
          {isAutomaticReceipt(row) && <AutomaticReceiptBadge />}
          {row.kind === "OFFSET" && <OffsetReceiptBadge />}
        </span>
      ),
    },
    { key: "status", header: C.status, cell: (row) => <ReceiptStatusDot status={row.status} /> },
    {
      key: "customer",
      header: C.customer,
      cell: (row) => (
        <CustomerName
          id={row.customerId}
          name={row.customerName}
          code={row.customerCode}
          className={CELL.name}
        />
      ),
    },
    {
      key: "installments",
      header: PAYMENT_LABELS.receipts.installmentsColumn,
      cell: (row) => <ReceiptInstallmentsCell receipt={row} />,
    },
    {
      key: "receivedOn",
      header: C.receivedOn,
      sortable: true,
      align: "right",
      cell: (row) => <DateCell iso={row.receivedOn} />,
    },
    {
      key: "amount",
      header: C.amount,
      sortable: true,
      align: "right",
      cell: (row) => <MoneyCell amount={row.amount} currency={row.currency} />,
    },
    {
      key: "recordedAt",
      header: C.recordedAt,
      sortable: true,
      align: "right",
      cell: (row) => <DateCell iso={row.recordedAt} />,
    },
  ],
  // Mã hợp đồng và số đợt không bao giờ bị cắt
  { reference: "code", installments: "code", receivedOn: "date", recordedAt: "date" },
);

/** "HD-… · Đợt 2" của một dòng phiếu thu; null khi BE không gửi hợp đồng của dòng. */
function lineLabel(line: PaymentReceipt["lines"][number]): string | null {
  if (!line.contractNumber) return null;
  return line.seq != null ? `${line.contractNumber} · Đợt ${line.seq}` : line.contractNumber;
}

/** Mã đơn ở dòng phụ: mở đơn khi có quyền xem đơn. */
function ReceiptOrderLink({ number, id }: { number: string; id: string | null | undefined }) {
  if (!id) return <span className="font-mono">{number}</span>;
  return (
    <PermittedLink
      permission={ORDER_PERMISSIONS.viewPage}
      href={ADMIN_ROUTES.orders.payment(id)}
      className="text-accent-text font-mono hover:underline"
      plainClassName="font-mono"
      onClick={(event) => event.stopPropagation()}
    >
      {number}
    </PermittedLink>
  );
}

/**
 * Các đợt phiếu thu đã trả: dòng đầu mã hợp đồng, dòng dưới "Đợt n" (thêm "+k đợt" khi trả nhiều đợt) và số đơn. Rê chuột
 * xem đủ các đợt kèm tên đợt.
 */
function ReceiptInstallmentsCell({ receipt }: { receipt: PaymentReceipt }) {
  const named = receipt.lines.filter((line) => !!line.contractNumber);
  const first = named[0];
  if (!first) return <span className={CELL.empty}>—</span>;
  const title = named
    .map((line) =>
      [lineLabel(line), line.name && installmentName(line.name)].filter(Boolean).join(" · "),
    )
    .join("\n");
  const orders = [...new Map(named.map((line) => [line.orderNumber, line.orderId] as const))];
  const installments = [
    first.seq != null && `Đợt ${first.seq}`,
    named.length > 1 && PAYMENT_LABELS.receipts.moreInstallments(named.length - 1),
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex flex-col gap-2 whitespace-nowrap" title={title}>
      {first.orderId ? (
        <PermittedLink
          permission={ORDER_PERMISSIONS.viewPage}
          href={ADMIN_ROUTES.orders.contract(first.orderId)}
          className={`${CELL.code} hover:underline`}
          plainClassName={CELL.ref}
          onClick={(event) => event.stopPropagation()}
        >
          {first.contractNumber}
        </PermittedLink>
      ) : (
        <span className={CELL.ref}>{first.contractNumber}</span>
      )}
      <span className={CELL.sub}>
        {installments}
        {orders.map(
          ([number, id], index) =>
            number && (
              <Fragment key={number}>
                {(installments || index > 0) && " · "}
                <ReceiptOrderLink number={number} id={id} />
              </Fragment>
            ),
        )}
      </span>
    </div>
  );
}
