"use client";

import { History } from "lucide-react";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";

import { formatDateTime } from "@/lib/format/date";

import { CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ConsolidationSettingChange } from "../types";

const H = L.history;
const DASH = "—";

const whoColumns = <
  T extends { changedAt: string; changedByName: string | null },
>(): ColumnDef<T>[] => [
  {
    key: "changedAt",
    header: H.changedAt,
    cell: (row) => <span className={CELL.date}>{formatDateTime(row.changedAt)}</span>,
  },
  { key: "changedBy", header: H.changedBy, cell: (row) => row.changedByName ?? DASH },
];
const noteColumn = <T extends { note: string | null }>(): ColumnDef<T> => ({
  key: "note",
  header: H.note,
  cell: (row) => <span className="whitespace-pre-line">{row.note ?? DASH}</span>,
});
const allowedText = (allowed: boolean) => (allowed ? L.switchOn : L.switchOff);

/** Nhật ký công tắc ghép đơn (S6): lúc, người đổi, trước → sau, ghi chú. */
export const SWITCH_COLUMNS: ColumnDef<ConsolidationSettingChange>[] = [
  ...whoColumns<ConsolidationSettingChange>(),
  {
    key: "allowed",
    header: H.allowed,
    cell: (row) => H.change(allowedText(row.allowedBefore), allowedText(row.allowedAfter)),
  },
  noteColumn<ConsolidationSettingChange>(),
];

/** Chưa có lần đổi nào (khác "lọc không ra" — bảng nhật ký không có bộ lọc). */
export const HISTORY_EMPTY = {
  icon: <History className="size-8" />,
  title: L.historyEmptyTitle,
  description: L.historyEmptyDescription,
};
