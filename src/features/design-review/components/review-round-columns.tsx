"use client";

import Link from "next/link";

import { ADMIN_ROUTES, DESIGN_ROUND_LABELS } from "@/constants";

import { formatDateTime } from "@/lib/format/date";

import { roundProgress, waitingSince } from "@/features/design-review/selectors";

import { CustomerName } from "@/components/backoffice/CustomerName";
import { CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ReviewRound } from "@/features/design-review/types";

/** Thứ tự cột danh sách vòng duyệt — nguồn của "Ẩn hiện cột" (cột dự án luôn hiện). */
export const ROUND_COLUMNS = [
  "project",
  "customer",
  "designs",
  "progress",
  "submittedAt",
  "waiting",
] as const;
export type RoundColumn = (typeof ROUND_COLUMNS)[number];
export const ROUND_LOCKED_COLUMNS: readonly RoundColumn[] = ["project"];
export const ROUND_COLUMN_LABELS: Record<RoundColumn, string> = {
  project: "Dự án",
  customer: "Khách hàng",
  designs: "Số thiết kế",
  progress: "Còn chờ / đã quyết",
  submittedAt: "Gửi lúc",
  waiting: "Chờ bao lâu",
};

/** So sánh cho sắp xếp ở FE — chỉ sắp các dòng của trang đang xem (BE không nhận tham số sort). */
const byText =
  <T,>(get: (row: T) => string | null | undefined) =>
  (a: T, b: T) =>
    (get(a) ?? "").localeCompare(get(b) ?? "", "vi");
const byNumber =
  <T,>(get: (row: T) => number) =>
  (a: T, b: T) =>
    get(a) - get(b);

/** Khác nhau giữa hàng đợi Điều phối và hàng đợi Sale: trang chi tiết, cách đếm "còn chờ" và lúc nào là đã quyết xong. */
export interface RoundColumnOptions {
  href: (roundId: string) => string;
  progress: (row: ReviewRound) => { waiting: number; decided: number };
  done: (row: ReviewRound) => boolean;
}

const COORDINATOR_OPTIONS: RoundColumnOptions = {
  href: ADMIN_ROUTES.designReviewRounds.detail,
  progress: (row) => {
    const { waiting, approved, returned } = roundProgress(row);
    return { waiting, decided: approved + returned };
  },
  done: (row) => row.closedAt != null,
};

/**
 * 6 cột của danh sách vòng duyệt; sắp xếp ở FE trong trang đang xem (BE trả mọi vòng, vòng thay đổi gần nhất trước). Lọc
 * ở header cột "Dự án" / "Khách hàng" do trang gắn (`withHeaderFilters`), chỉ xét trang đang xem.
 */
export function reviewRoundColumns(
  now: Date,
  { href, progress, done }: RoundColumnOptions = COORDINATOR_OPTIONS,
): ColumnDef<ReviewRound>[] {
  return [
    {
      key: "project",
      header: "Dự án",
      sortable: true,
      compare: byText((row) => row.projectName),
      cell: (row) => (
        <Link
          href={href(row.id)}
          className="text-accent-text font-medium hover:underline"
          onClick={(event) => event.stopPropagation()}
        >
          {row.projectName}
        </Link>
      ),
    },
    {
      key: "customer",
      header: "Khách hàng",
      sortable: true,
      compare: byText((row) => row.customerName),
      cell: (row) => (
        <CustomerName id={row.customerId} name={row.customerName} className={CELL.name} />
      ),
    },
    {
      key: "designs",
      header: "Số thiết kế",
      sortable: true,
      compare: byNumber((row) => row.designs.length),
      align: "right",
      cell: (row) => <span className={CELL.number}>{row.designs.length}</span>,
    },
    {
      key: "progress",
      header: "Còn chờ / đã quyết",
      sortable: true,
      compare: byNumber((row) => progress(row).waiting),
      align: "right",
      cell: (row) => {
        const { waiting, decided } = progress(row);
        return (
          <span className={CELL.number}>
            {waiting} / {decided}
          </span>
        );
      },
    },
    {
      key: "submittedAt",
      header: "Gửi lúc",
      sortable: true,
      compare: byText((row) => row.submittedAt),
      cell: (row) => <span className={CELL.date}>{formatDateTime(row.submittedAt)}</span>,
    },
    {
      key: "waiting",
      header: "Chờ bao lâu",
      sortable: true,
      compare: (a, b) => b.submittedAt.localeCompare(a.submittedAt),
      // Vòng đã quyết xong không còn "chờ": hiện trạng thái đã quyết thay cho thời gian chờ
      cell: (row) => (
        <span className={CELL.text}>
          {done(row)
            ? DESIGN_ROUND_LABELS.statusDecided
            : (waitingSince({ reviewRequestedAt: row.submittedAt }, now) ?? "—")}
        </span>
      ),
    },
  ];
}
