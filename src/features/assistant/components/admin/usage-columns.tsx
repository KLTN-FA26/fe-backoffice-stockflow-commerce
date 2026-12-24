import { USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { CELL } from "@/components/shared/column-helpers";

import { featureLabel, usageRoleLabel } from "../../selectors-admin";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { Usage } from "../../types";

export type UsageRow = Usage["rows"][number];

const C = USAGE_LABELS.columns;

export const usageRowKey = (row: UsageRow) => `${row.day}|${row.featureKey}|${row.role}`;

/** Bảng số liệu đi kèm biểu đồ (skill dataviz: luôn có bảng xem được) — một dòng là một ngày × tính năng × vai trò. */
export const USAGE_COLUMNS: ColumnDef<UsageRow>[] = [
  {
    key: "day",
    header: C.day,
    sortable: true,
    compare: (a, b) => a.day.localeCompare(b.day),
    className: "whitespace-nowrap",
    cell: (row) => <span className={CELL.date}>{formatDate(row.day)}</span>,
  },
  {
    key: "feature",
    header: C.feature,
    sortable: true,
    compare: (a, b) => featureLabel(a.featureKey).localeCompare(featureLabel(b.featureKey), "vi"),
    cell: (row) => featureLabel(row.featureKey),
  },
  {
    key: "role",
    header: C.role,
    cell: (row) => usageRoleLabel(row.role),
  },
  {
    key: "uses",
    header: C.uses,
    align: "right",
    sortable: true,
    compare: (a, b) => a.uses - b.uses,
    cell: (row) => <span className={CELL.number}>{formatNumber(row.uses)}</span>,
  },
];
