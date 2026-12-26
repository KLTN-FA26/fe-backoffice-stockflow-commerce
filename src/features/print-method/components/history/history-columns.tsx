import {
  PRINT_HISTORY_LABELS as H,
  PRINT_RULE_CHANGE_ACTION_LABELS,
  PRINT_RULE_TIER_LABELS,
} from "@/constants";

import { formatDateTime } from "@/lib/format";

import {
  changedFields,
  changeTarget,
  type ValueLabels,
} from "@/features/print-method/history-selectors";

import { CELL } from "@/components/shared/column-helpers";

import type { PrintRuleChange } from "@/features/print-method/history";
import type { ColumnDef } from "@/components/shared/DataTable";

const SUB = "text-ink-tertiary block text-xs";

/** Thay đổi của một dòng: "Nhãn: trước → sau" (thêm chỉ có sau, xoá chỉ có trước). */
function ChangeList({ change, labels }: { change: PrintRuleChange; labels: ValueLabels }) {
  const fields = changedFields(change, labels);
  return (
    <div className="space-y-0.5 text-[0.8125rem]">
      <span className="text-ink-primary block font-medium">
        {PRINT_RULE_CHANGE_ACTION_LABELS[change.action] ?? change.action}
      </span>
      {fields.length === 0 ? (
        <span className={SUB}>{H.noFieldChange}</span>
      ) : (
        <ul className="space-y-0.5">
          {fields.map((field) => (
            <li key={field.key} className="text-ink-secondary">
              <span>{field.label}: </span>
              {field.before != null && <span className="line-through">{field.before}</span>}
              {field.before != null && field.after != null && <span> → </span>}
              {field.after != null && <span className="text-ink-primary">{field.after}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Cột bảng lịch sử (FE-02 §B4). Một lần lưu ghi nhiều dòng chung `changeSetId`: thời điểm, người sửa chỉ hiện ở dòng đầu
 * của lần lưu trong trang, các dòng sau ghi "cùng lần lưu".
 */
export function historyColumns(
  starts: ReadonlySet<string>,
  /** Nhãn đọc từ dữ liệu của từng dòng: tên chất liệu tuỳ hình dạng của loại sản phẩm in ở dòng đó. */
  labelsOf: (change: PrintRuleChange) => ValueLabels,
): ColumnDef<PrintRuleChange>[] {
  return [
    {
      key: "when",
      header: H.colWhen,
      className: "min-w-44",
      cell: (row) =>
        starts.has(row.id) ? (
          <>
            <span className={`${CELL.number} block text-left`}>
              {formatDateTime(row.changedAt)}
            </span>
            <span className={SUB}>{row.changedByName ?? H.unknownUser}</span>
          </>
        ) : (
          <span className={SUB}>{H.sameSave}</span>
        ),
    },
    {
      key: "tier",
      header: H.colTier,
      className: "min-w-36",
      cell: (row) => <span>{PRINT_RULE_TIER_LABELS[row.tier] ?? row.tier}</span>,
    },
    {
      key: "target",
      header: H.colTarget,
      className: "min-w-48",
      cell: (row) => (
        <span className="font-[family-name:var(--font-mono)] text-[0.8125rem]">
          {changeTarget(row)}
        </span>
      ),
    },
    {
      key: "changes",
      header: H.colChanges,
      className: "min-w-72",
      cell: (row) => <ChangeList change={row} labels={labelsOf(row)} />,
    },
    {
      key: "reason",
      header: H.colReason,
      className: "min-w-48",
      cell: (row) => (
        <span className="text-ink-secondary whitespace-normal">{row.reason ?? H.none}</span>
      ),
    },
  ];
}
