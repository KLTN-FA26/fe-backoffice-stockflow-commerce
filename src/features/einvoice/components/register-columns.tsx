import { ORDER_FINANCE_LABELS } from "@/constants";
import { EINVOICE_LABELS } from "@/constants/labels-einvoice";
import { CELL, StackText } from "@/components/shared/column-helpers";
import { moneyTableColumns } from "@/components/shared/MoneyTableColumns";

import { issuedReference } from "../selectors";

import { BuyerCell, DateCell, EInvoiceStatusDot, MoneyCell, TypeText } from "./primitives";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { RegisterEntry } from "../types";

const C = EINVOICE_LABELS.columns;
const R = EINVOICE_LABELS.register;
const F = ORDER_FINANCE_LABELS;

/**
 * Cột của bảng kê, cùng thứ tự với danh sách hoá đơn. Số hoá đơn không mở được gì: BE không gửi id của hoá đơn trong bảng kê.
 * Cột trạng thái phân biệt hoá đơn đã bị thay thế, vì bảng kê có cả nó lẫn hoá đơn thay thế nó.
 */
export const REGISTER_COLUMNS: ColumnDef<RegisterEntry>[] = moneyTableColumns(
  [
    {
      key: "reference",
      header: R.referenceAndOrder,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className={CELL.sku}>{issuedReference(row)}</span>
          {row.orderNumber && (
            <span className="text-ink-secondary font-[family-name:var(--font-mono)] text-xs">
              {row.orderNumber}
            </span>
          )}
        </div>
      ),
    },
    { key: "status", header: C.status, cell: (row) => <EInvoiceStatusDot status={row.status} /> },
    {
      key: "type",
      header: C.type,
      cell: (row) => (
        <StackText
          main={<TypeText type={row.type} adjusted={row.adjusted} />}
          sub={row.originalReference && R.ofOriginal(row.originalReference)}
        />
      ),
    },
    {
      key: "buyer",
      header: C.buyer,
      cell: (row) => <BuyerCell name={row.buyerName} taxCode={row.buyerTaxCode} />,
    },
    {
      key: "issueDate",
      header: C.issueDate,
      align: "right",
      cell: (row) => <DateCell iso={row.issueDate} />,
    },
    {
      key: "subtotal",
      header: F.netWithFees,
      align: "right",
      cell: (row) => <MoneyCell amount={row.subtotal} />,
    },
    {
      key: "tax",
      header: F.tax,
      align: "right",
      cell: (row) => <MoneyCell amount={row.taxTotal} />,
    },
    {
      key: "grandTotal",
      header: F.total,
      align: "right",
      cell: (row) => <MoneyCell amount={row.grandTotal} />,
    },
  ],
  { reference: "code", issueDate: "date" },
);
