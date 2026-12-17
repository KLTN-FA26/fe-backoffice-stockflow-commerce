"use client";

import { cn } from "cn";

import { PAYMENT_LABELS } from "@/constants/labels-payment";
import { DataTable } from "@/components/shared/DataTable";

import { anyReduced } from "../installment-reduced";
import { withRemaindersAfterParents } from "../installment-split";

import { buildInstallmentColumns } from "./installment-columns";

import type { Installment } from "../types";

/**
 * Các đợt thanh toán của một đơn, gọn, cho trang chi tiết đơn (docs 15 §5.2): tên đợt (link sang chi tiết đợt, mốc và
 * đợt giao ở dòng phụ), hạn trả, số tiền, đã giảm (P8, BR-37 — chỉ khi có đợt bị trừ), đã thu, còn phải thu, trạng thái.
 * Không thao tác — lập phiếu thu ở màn các đợt của đơn. Bảng đặt thẳng trong panel, không bọc thêm khung (ERP UI mục 14).
 */
export function OrderInstallmentsTable({ installments }: { installments: readonly Installment[] }) {
  const reduced = anyReduced(installments);
  const columns = buildInstallmentColumns(undefined, [
    "contract",
    "order",
    "customer",
    "milestone",
    "batch",
    ...(reduced ? [] : (["reduced"] as const)),
  ]).map((column) => ({
    ...column,
    sortable: false,
    className: cn(column.className, "px-2.5"),
    headerClassName: cn(column.headerClassName, "px-2.5"),
  }));
  return (
    <DataTable
      columns={columns}
      // P8 (BR-38): đợt con "phần còn lại" đứng ngay dưới đợt gốc của nó
      data={withRemaindersAfterParents(installments)}
      rowKey={(row) => row.installmentId}
      dense
      pageSize={50}
      caption={`${installments.length} ${PAYMENT_LABELS.installments.pageTitle.toLowerCase()}`}
    />
  );
}
