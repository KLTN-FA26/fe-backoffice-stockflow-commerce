import { cn } from "cn";
import { Fragment } from "react";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import type { WorkSummary } from "../../work-home";

const figure = (value: number | undefined) => (value === undefined ? L.unknown : String(value));

/**
 * "N việc · M quá hạn · K đang chờ người khác · phạm vi". Số chưa biết (còn hàng đang tải / lỗi) hiện "—", không bao
 * giờ là số đoán. Phần quá hạn chỉ có khi bộ có hàng quá hạn, tô danger khi > 0; phần chờ chỉ khi bộ có hàng chờ.
 */
export function WorkSummaryLine({ summary, scope }: { summary?: WorkSummary; scope: string }) {
  const parts: { key: string; text: string; danger?: boolean }[] = [];
  if (summary) {
    parts.push({ key: "items", text: L.summary.items(figure(summary.items)) });
    if (summary.hasOverdueRows)
      parts.push({
        key: "overdue",
        text: L.summary.overdue(figure(summary.overdue)),
        danger: (summary.overdue ?? 0) > 0,
      });
    if (summary.hasWaitingRows)
      parts.push({ key: "waiting", text: L.summary.waiting(figure(summary.waiting)) });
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
