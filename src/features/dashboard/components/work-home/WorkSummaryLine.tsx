import { cn } from "cn";
import { Fragment } from "react";

import { WORK_QUEUE_LABELS as L } from "@/constants/dashboard";

import type { WorkSummary } from "../../work-home";

/**
 * "N việc · M quá hạn · K đang chờ người khác · phạm vi". Số chưa biết (còn hàng đang tải / lỗi) không bao giờ là số đoán:
 * tổng chưa biết đọc "Đang đếm việc…". Quá hạn và đang chờ chỉ nói khi biết là có: nhiều loại việc không có hạn trong dữ
 * liệu máy chủ gửi, nên "0 quá hạn" là một câu không ai dám chắc.
 */
export function WorkSummaryLine({ summary, scope }: { summary?: WorkSummary; scope: string }) {
  const parts: { key: string; text: string; danger?: boolean }[] = [];
  if (summary) {
    const { items, overdue, waiting } = summary;
    parts.push({
      key: "items",
      text: items === undefined ? L.summary.counting : L.summary.items(String(items)),
    });
    if (overdue)
      parts.push({ key: "overdue", text: L.summary.overdue(String(overdue)), danger: true });
    if (waiting) parts.push({ key: "waiting", text: L.summary.waiting(String(waiting)) });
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
