import { cn } from "cn";
import { Fragment } from "react";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import type { WorkSummary } from "../../work-home";

/**
 * "N việc · M quá hạn · K đang chờ người khác · phạm vi". Số chưa biết (còn hàng đang tải / lỗi) không bao giờ là số
 * đoán, cũng không là "—": tổng chưa biết đọc "Đang đếm việc…", phần quá hạn / đang chờ chưa biết thì không hiện
 * (vòng kiểm 3 S9, M1). Phần quá hạn chỉ có khi bộ có hàng quá hạn, tô danger khi > 0; phần chờ chỉ khi bộ có hàng chờ.
 */
export function WorkSummaryLine({ summary, scope }: { summary?: WorkSummary; scope: string }) {
  const parts: { key: string; text: string; danger?: boolean }[] = [];
  if (summary) {
    parts.push({
      key: "items",
      text:
        summary.items === undefined ? L.summary.counting : L.summary.items(String(summary.items)),
    });
    if (summary.hasOverdueRows && summary.overdue !== undefined)
      parts.push({
        key: "overdue",
        text: L.summary.overdue(String(summary.overdue)),
        danger: summary.overdue > 0,
      });
    if (summary.hasWaitingRows && summary.waiting !== undefined)
      parts.push({ key: "waiting", text: L.summary.waiting(String(summary.waiting)) });
  }
  parts.push({ key: "scope", text: scope });
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 && " · "}
          <span className={cn(part.danger && "text-danger font-semibold")}>{part.text}</span>
        </Fragment>
      ))}
    </>
  );
}
