import { cn } from "cn";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { columnLabel, tableTitle, visibleColumns } from "../answer-labels";

import type { AnswerTable } from "../../types";

const L = ASSISTANT_CHAT_LABELS.answer;
const EMPTY_CELL = "—";

type Cell = AnswerTable["rows"][number][string] | undefined;

/** Ô là dữ liệu người gõ: luôn hiện dạng CHỮ (React tự thoát), không bao giờ HTML. */
function cellText(value: Cell): string {
  if (value === null || value === undefined || value === "") return EMPTY_CELL;
  return String(value);
}

/** Cột số: mọi ô có giá trị đều là số → căn phải cả tiêu đề lẫn ô. */
function isNumericColumn(table: AnswerTable, column: string): boolean {
  const values = table.rows.map((row) => row[column]).filter((v) => v !== null && v !== undefined);
  return values.length > 0 && values.every((v) => typeof v === "number");
}

/**
 * Bảng dữ liệu tra được, hiện dưới câu trả lời (câu trả lời tóm tắt, không lặp lại các dòng). Tên bảng / tên cột là
 * nhãn đọc được (`answer-labels.ts`), không có cột UUID. Cột số căn phải + tabular. Nhiều dòng → cuộn, header dính.
 */
export function AnswerTables({
  tables,
  showTitle = true,
}: {
  tables: readonly AnswerTable[];
  /** Ẩn tên bảng khi khối chứa đã có tiêu đề (thẻ "Hôm nay"); `caption` vẫn còn cho trình đọc màn hình. */
  showTitle?: boolean;
}) {
  if (tables.length === 0) return null;
  return (
    <div className="space-y-2">
      {tables.map((table) => {
        const title = tableTitle(table);
        const columns = visibleColumns(table.columns);
        const numeric = new Set(columns.filter((column) => isNumericColumn(table, column)));
        return (
          <div key={`${table.tool}-${table.key}`} className="space-y-1">
            {showTitle && <p className="text-ink-secondary text-[0.75rem] font-medium">{title}</p>}
            <div className="border-border-default overflow-hidden rounded-(--r-md) border">
              <div className="max-h-64 overflow-auto">
                <table className="w-full border-collapse text-[0.75rem]">
                  <caption className="sr-only">{title}</caption>
                  <thead className="bg-bg-subtle sticky top-0">
                    <tr>
                      {columns.map((column) => (
                        <th
                          key={column}
                          scope="col"
                          className={cn(
                            "text-ink-primary px-2 py-1 font-semibold whitespace-nowrap",
                            numeric.has(column) ? "text-right" : "text-left",
                          )}
                        >
                          {columnLabel(column)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-(--table-line)">
                    {table.rows.map((row, index) => (
                      <tr key={index}>
                        {columns.map((column) => (
                          <td
                            key={column}
                            className={cn(
                              "text-ink-primary px-2 py-1",
                              numeric.has(column) &&
                                "text-right font-[family-name:var(--font-mono)] tabular-nums",
                            )}
                          >
                            {cellText(row[column])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {table.truncated && (
                <p className="text-ink-secondary bg-bg-subtle px-2 py-1 text-[0.6875rem]">
                  {L.tableRows(table.rows.length, table.total)}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
