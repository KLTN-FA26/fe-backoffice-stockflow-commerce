"use client";

import { Eye } from "lucide-react";
import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { FREIGHT_BOOKING_LABELS as FB, FREIGHT_OVERRUN_LABELS } from "@/constants/labels-freight";

import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { rowActionsColumn } from "@/components/shared/RowActionsMenu";

import { overrunText, vehicleText } from "../selectors";
import { MONO } from "./copy";
import { FreightOverrunStatusDot } from "./FreightOverrunStatusDot";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { FreightOverrunReview } from "../types";

const C = FREIGHT_OVERRUN_LABELS.columns;
const DASH = "—";

/**
 * Năm cột dữ liệu (không cần ẩn hiện cột) + "Thao tác": chuyến (mã, link sang chi tiết; kho bên dưới), hãng · loại xe, giá
 * xin đặt chưa VAT (dưới: % vượt và ngân sách chuyến), người gửi + lúc gửi, trạng thái.
 */
export const FREIGHT_OVERRUN_COLUMNS: ColumnDef<FreightOverrunReview>[] = [
  {
    key: "load",
    header: C.load,
    cell: (row) => (
      <div className="flex flex-col items-start">
        <Link
          href={ADMIN_ROUTES.freightOverruns.detail(row.id)}
          className={`text-accent-text text-[0.8125rem] font-medium hover:underline ${MONO}`}
        >
          {row.loadCode}
        </Link>
        <span className="text-ink-tertiary text-xs">{row.warehouseName ?? DASH}</span>
      </div>
    ),
  },
  {
    key: "carrier",
    header: C.carrier,
    cell: (row) => (
      <div className="flex flex-col">
        <span className="text-ink-primary">{row.carrierName ?? DASH}</span>
        <span className="text-ink-tertiary text-xs">{vehicleText(row)}</span>
      </div>
    ),
  },
  {
    key: "price",
    header: C.price,
    align: "right",
    cell: (row) => (
      <div className="flex flex-col items-end">
        <span className={`${MONO} text-ink-primary`}>{formatMoney(row.priceExclVat, "VND")}</span>
        <span className="text-ink-tertiary text-xs whitespace-nowrap">
          {C.overrun} {overrunText(row)} · {FB.budget}{" "}
          <span className={MONO}>{formatMoney(row.freightBudget, "VND")}</span>
        </span>
      </div>
    ),
  },
  {
    key: "requested",
    header: C.requested,
    cell: (row) => (
      <div className="flex flex-col">
        <span className="text-ink-primary">{row.requestedByName ?? DASH}</span>
        <span className="text-ink-tertiary text-xs tabular-nums">
          {formatDateTime(row.requestedAt)}
        </span>
      </div>
    ),
  },
  {
    key: "status",
    header: C.status,
    cell: (row) => <FreightOverrunStatusDot status={row.status} />,
  },
  rowActionsColumn((row) => ({
    label: FREIGHT_OVERRUN_LABELS.rowMenu(row.loadCode),
    actions: [
      {
        label: FREIGHT_OVERRUN_LABELS.viewDetail,
        icon: Eye,
        href: ADMIN_ROUTES.freightOverruns.detail(row.id),
      },
    ],
  })),
];
