import Link from "next/link";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { safeAdminHref } from "../../selectors";
import { tableTitle } from "../answer-labels";
import { todayRowView } from "../today-rows";

import type { AnswerTable } from "../../types";

const L = ASSISTANT_CHAT_LABELS.answer;
const MONO = "font-[family-name:var(--font-mono)]";

/**
 * Một phần của thẻ "Hôm nay" dạng danh sách gọn vừa drawer (vòng sửa 1, mục 2): mỗi dòng = mã chứng từ (link khi mở
 * được) + số tiền căn phải (mono, tabular), dưới là các trường đã định dạng "Nhãn: giá trị", xuống dòng khi dài. Không
 * bảng, không cuộn ngang.
 */
export function TodayRows({ table }: { table: AnswerTable }) {
  if (table.rows.length === 0) return null;
  return (
    <div className="space-y-1">
      <ul
        aria-label={tableTitle(table)}
        className="border-border-default divide-y divide-(--table-line) rounded-(--r-md) border"
      >
        {table.rows.map((row, index) => {
          const view = todayRowView(row, table.columns);
          const href = view.title ? safeAdminHref(view.title.href) : null;
          return (
            <li key={view.title?.text ?? index} className="space-y-0.5 px-2.5 py-1.5">
              <div className="flex min-w-0 items-baseline justify-between gap-2 text-[0.8125rem]">
                {view.title &&
                  (href ? (
                    <Link
                      href={href}
                      className={`text-accent-text focus-visible:ring-brand min-w-0 truncate rounded-(--r-sm) font-medium underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none ${MONO}`}
                    >
                      {view.title.text}
                    </Link>
                  ) : (
                    <span className={`text-ink-primary min-w-0 truncate font-medium ${MONO}`}>
                      {view.title.text}
                    </span>
                  ))}
                {view.money && (
                  <span
                    className={`text-ink-primary ml-auto shrink-0 text-right font-medium tabular-nums ${MONO}`}
                  >
                    {view.money}
                  </span>
                )}
              </div>
              {view.fields.length > 0 && (
                <p className="text-ink-secondary text-[0.75rem] break-words">
                  {view.fields.map((field, i) => (
                    <span key={field.key}>
                      {i > 0 && " · "}
                      {field.label}: <span className="tabular-nums">{field.text}</span>
                    </span>
                  ))}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {table.truncated && (
        <p className="text-ink-secondary text-[0.6875rem] tabular-nums">
          {L.tableRows(table.rows.length, table.total)}
        </p>
      )}
    </div>
  );
}
