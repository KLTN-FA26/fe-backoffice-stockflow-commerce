import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import type { AnswerTable } from "../../types";

const L = ASSISTANT_CHAT_LABELS.answer;
const EMPTY_CELL = "—";

/** Ô là dữ liệu người gõ: luôn hiện dạng CHỮ (React tự thoát), không bao giờ HTML. */
function cellText(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === "") return EMPTY_CELL;
  return String(value);
}

/**
 * Bảng dữ liệu tra được, hiện dưới câu trả lời (câu trả lời tóm tắt, không lặp lại các dòng). Số căn phải + tabular.
 * Nhiều dòng → cuộn trong khung, header dính.
 */
export function AnswerTables({ tables }: { tables: readonly AnswerTable[] }) {
  if (tables.length === 0) return null;
  return (
    <div className="space-y-2">
      {tables.map((table) => (
        <div
          key={`${table.tool}-${table.key}`}
          className="border-border-default overflow-hidden rounded-(--r-sm) border"
        >
          <div className="max-h-64 overflow-auto">
            <table className="w-full border-collapse text-[0.75rem]">
              <caption className="sr-only">{L.tableCaption(table.key)}</caption>
              <thead className="bg-bg-subtle sticky top-0">
                <tr>
                  {table.columns.map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="text-ink-secondary px-2 py-1 text-left font-medium whitespace-nowrap"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-(--table-line)">
                {table.rows.map((row, index) => (
                  <tr key={index}>
                    {table.columns.map((column) => {
                      const value = row[column];
                      return (
                        <td
                          key={column}
                          className={
                            typeof value === "number"
                              ? "text-ink-primary px-2 py-1 text-right font-[family-name:var(--font-mono)] tabular-nums"
                              : "text-ink-primary px-2 py-1"
                          }
                        >
                          {cellText(value)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {table.truncated && (
            <p className="text-ink-tertiary bg-bg-subtle px-2 py-1 text-[0.6875rem]">
              {L.tableRows(table.rows.length, table.total)}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
