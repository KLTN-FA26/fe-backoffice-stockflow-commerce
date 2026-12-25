import Link from "next/link";
import { ExternalLink, FileSignature } from "lucide-react";

import {
  ADMIN_ROUTES,
  ORDER_PERMISSIONS,
  SALES_CONTRACT_STATUS_LABELS,
  SALES_CONTRACT_STATUS_TONE_KEY,
} from "@/constants";

import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { PermittedLink } from "@/components/backoffice/PermittedLink";
import { CELL } from "@/components/shared/column-helpers";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { StatusDot } from "@/components/shared/StatusDot";

import { ContractEsignBadges } from "./ContractEsignBadges";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ContractListRow } from "../../sales-contract-esign-api";
import type { SalesContract } from "../../sales-contract-schemas";

const termsReview = (value: string | null | undefined): SalesContract["termsReview"] =>
  value === "PENDING" || value === "APPROVED" || value === "REJECTED" || value === "NONE"
    ? value
    : undefined;
export const CONTRACT_LIST_COLUMNS: ColumnDef<ContractListRow>[] = [
  {
    key: "contractNumber",
    header: "Hợp đồng / Đơn hàng",
    cell: (row) => (
      <div>
        {row.orderId ? (
          <Link
            href={ADMIN_ROUTES.orders.contract(row.orderId)}
            className={`${CELL.code} hover:underline`}
          >
            {row.contractNumber ?? row.orderNumber ?? "Mở hợp đồng"}
          </Link>
        ) : (
          "—"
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
          {row.revision != null && ` · Phiên bản ${row.revision}`}
        </p>
      </div>
    ),
  },
  {
    key: "status",
    header: "Trạng thái",
    cell: (row) => (
      <div className="flex flex-wrap gap-2">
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
    ),
  },
  {
    key: "customerName",
    header: "Khách hàng / Sale phụ trách",
    cell: (row) => (
      <div>
        <CustomerName id={row.customerId} name={row.customerName} className={CELL.name} />
        <p className="text-ink-tertiary text-xs">{row.salesOwnerName}</p>
      </div>
    ),
  },
  {
    key: "totalAmount",
    header: "Giá trị",
    align: "right",
    cell: (row) => (
      <span className={CELL.number}>
        {row.totalAmount != null ? formatMoney(row.totalAmount, "VND") : "—"}
      </span>
    ),
  },
  {
    key: "signBy",
    header: "Hạn ký",
    cell: (row) => <span className={CELL.date}>{row.signBy ? formatDate(row.signBy) : "—"}</span>,
  },
  // Một nút "⋯" (backoffice-erp-ui A6) — ký / duyệt điều khoản làm ở tab Hợp đồng của đơn
  rowActionsColumn<ContractListRow>((row) => ({
    label: `Thao tác — ${row.contractNumber ?? row.orderNumber ?? "hợp đồng"}`,
    actions: row.orderId
      ? [
          {
            label: "Mở hợp đồng",
            icon: FileSignature,
            href: ADMIN_ROUTES.orders.contract(row.orderId),
          },
          {
            label: "Mở đơn",
            icon: ExternalLink,
            href: ADMIN_ROUTES.orders.detail(row.orderId),
          },
        ]
      : [],
  })),
];
