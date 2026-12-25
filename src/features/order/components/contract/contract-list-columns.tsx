import { ExternalLink, FileSignature, MessageSquare } from "lucide-react";

import {
  ADMIN_ROUTES,
  CHAT_PERMISSIONS,
  ORDER_PERMISSIONS,
  SALES_CONTRACT_STATUS_LABELS,
  SALES_CONTRACT_STATUS_TONE_KEY,
} from "@/constants";
import { CONTRACT_LIST_LABELS as L } from "@/constants/labels-contract-list";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL, EmptyCell } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { ContractEsignBadges } from "./ContractEsignBadges";

import type { PermissionCode } from "@/lib/auth";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { ContractListRow } from "../../sales-contract-esign-api";
import type { SalesContract } from "../../sales-contract-schemas";

type Can = (code: PermissionCode) => boolean;

const termsReview = (value: string | null | undefined): SalesContract["termsReview"] =>
  value === "PENDING" || value === "APPROVED" || value === "REJECTED" || value === "NONE"
    ? value
    : undefined;

/** Waiting for the customer: the deadline. Signed by one side or both: when. Before that and after a cancellation: nothing. */
function statusDate(row: ContractListRow): string | null {
  switch (row.status) {
    case "SENT":
      return row.signBy ? L.dates.signBy(formatDate(row.signBy)) : null;
    case "CUSTOMER_SIGNED":
      return row.customerSignedAt ? L.dates.customerSigned(formatDate(row.customerSignedAt)) : null;
    case "SIGNED":
    case "COMPLETED":
    case "LIQUIDATED":
      return row.signedAt ? L.dates.signed(formatDate(row.signedAt)) : null;
    default:
      return null;
  }
}

function StatusCell({ row }: { row: ContractListRow }) {
  const date = statusDate(row);
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex flex-wrap items-center gap-2">
        {row.status && (
          <StatusDot
            domain="order"
            status={SALES_CONTRACT_STATUS_TONE_KEY[row.status]}
            label={SALES_CONTRACT_STATUS_LABELS[row.status]}
          />
        )}
        <ContractEsignBadges
          contract={{ termsReview: termsReview(row.termsReview), overdueToSign: row.overdueToSign }}
        />
      </div>
      {date && <span className={CELL.sub}>{date}</span>}
    </div>
  );
}

function rowActions(row: ContractListRow, can: Can, chat: boolean): RowAction[] {
  const order =
    row.orderId && can(ORDER_PERMISSIONS.viewPage)
      ? [
          {
            label: L.actions.openContract,
            icon: FileSignature,
            href: ADMIN_ROUTES.orders.contract(row.orderId),
          },
          {
            label: L.actions.openOrder,
            icon: ExternalLink,
            href: ADMIN_ROUTES.orders.detail(row.orderId),
          },
        ]
      : [];
  return chat && row.customerId && can(CHAT_PERMISSIONS.viewPage)
    ? [
        ...order,
        {
          label: L.actions.openChat,
          icon: MessageSquare,
          href: ADMIN_ROUTES.chat.ofCustomer(row.customerId),
        },
      ]
    : order;
}

/**
 * Cột danh sách hợp đồng: số hợp đồng mở tab Hợp đồng của đơn (như cả dòng), số đơn mở đơn. `ofCustomer`: bảng nằm trên
 * trang của khách, bỏ cột khách và "Mở chat" (đầu trang đã có). Ký / duyệt điều khoản làm ở tab Hợp đồng của đơn.
 */
export function contractListColumns(
  can: Can,
  { ofCustomer = false }: { ofCustomer?: boolean } = {},
): ColumnDef<ContractListRow>[] {
  const customer: ColumnDef<ContractListRow> = {
    key: "customerName",
    header: L.columns.customer,
    cell: (row) => (
      <div>
        <CustomerName id={row.customerId} name={row.customerName} className={CELL.name} />
        <p className="text-ink-tertiary text-xs">{row.salesOwnerName}</p>
      </div>
    ),
  };
  return [
    {
      key: "contractNumber",
      header: L.columns.contract,
      cell: (row) => (
        // A flex column: margins between siblings do nothing after an inline link
        <div className="flex flex-col items-start gap-2">
          {row.orderId ? (
            <PermittedLink
              permission={ORDER_PERMISSIONS.viewPage}
              href={ADMIN_ROUTES.orders.contract(row.orderId)}
              className={`${CELL.code} hover:underline`}
              plainClassName={CELL.sku}
            >
              {row.contractNumber ?? row.orderNumber ?? L.openUnnumbered}
            </PermittedLink>
          ) : (
            <EmptyCell />
          )}
          <p className="text-ink-tertiary text-xs">
            {row.orderId && row.orderNumber && (
              <PermittedLink
                permission={ORDER_PERMISSIONS.viewPage}
                href={ADMIN_ROUTES.orders.detail(row.orderId)}
                className="text-accent-text font-mono hover:underline"
                plainClassName="font-mono"
              >
                {row.orderNumber}
              </PermittedLink>
            )}
            {row.revision != null && ` · ${L.revision(row.revision)}`}
          </p>
        </div>
      ),
    },
    { key: "status", header: L.columns.status, cell: (row) => <StatusCell row={row} /> },
    ...(ofCustomer ? [] : [customer]),
    {
      key: "totalAmount",
      header: L.columns.total,
      align: "right",
      cell: (row) =>
        row.totalAmount != null ? (
          <span className={CELL.number}>{formatMoney(row.totalAmount, "VND")}</span>
        ) : (
          <EmptyCell />
        ),
    },
    rowActionsColumn<ContractListRow>((row) => ({
      label: L.actions.menu(row.contractNumber ?? row.orderNumber ?? L.actions.unnamed),
      actions: rowActions(row, can, !ofCustomer),
    })),
  ];
}
