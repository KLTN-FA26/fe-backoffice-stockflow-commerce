"use client";

import Link from "next/link";

import { ADMIN_ROUTES } from "@/constants";
import { QUOTE_REQUEST_ADDRESS_LABELS as L } from "@/constants/labels-quote-project";
import { CodeText } from "@/components/shared/CodeText";

import type { ProjectQuoteRequest, ProjectQuoteRequestLine } from "../types";

/**
 * Địa chỉ giao của yêu cầu báo giá (flow audit 2026-12-03 §3): mỗi dự án một yêu cầu mở cho mỗi địa chỉ, nên địa chỉ là
 * thứ phân biệt hai yêu cầu cùng dự án. BE đọc nhãn từ sổ địa chỉ hiện tại; null = chưa chọn hoặc đã xoá.
 */
export function RequestAddressLine({ row }: { row: ProjectQuoteRequest }) {
  const label = row.deliveryAddressLabel ?? L.noAddress;
  return (
    <span className="text-ink-tertiary block max-w-[14rem] truncate text-xs" title={label}>
      {L.address}: {label}
    </span>
  );
}

/**
 * Ô "Địa chỉ giao" ở trang chi tiết: nhãn, báo giá lập từ đây sẽ giao tới đó, và luật một yêu cầu mở mỗi địa chỉ — luật là
 * tooltip của địa chỉ, không phải một câu trên màn (ghi chú trên màn 1–3 từ).
 */
export function RequestAddressFact({ request }: { request: ProjectQuoteRequest }) {
  return (
    <span className="flex flex-col gap-0.5">
      <span title={L.duplicateHint}>{request.deliveryAddressLabel ?? L.noAddress}</span>
      {request.status === "OPEN" && (
        <span className="text-ink-tertiary text-xs">{L.quoteStartsHere}</span>
      )}
      <Link
        href={`${ADMIN_ROUTES.designProjectQuoteRequests.list}?projectId=${encodeURIComponent(request.projectId)}&status=ALL`}
        className="text-accent-text text-xs hover:underline"
      >
        {L.projectRequests}
      </Link>
    </span>
  );
}

/** Thiết kế này đã ở đâu khác (yêu cầu khác, báo giá đang làm, đơn chưa ký, hợp đồng đã ký) — tránh báo hai lần. */
export function AlreadyOnList({ line }: { line: ProjectQuoteRequestLine }) {
  if (line.alreadyOn.length === 0) return null;
  return (
    <div className="text-xs">
      <p className="text-ink-tertiary">{L.alreadyOn}</p>
      <ul className="text-ink-secondary space-y-0.5">
        {line.alreadyOn.map((item, index) => (
          <li key={`${item.where}-${item.requestId ?? item.quoteId ?? index}`}>
            {L.places[item.where]} ·{" "}
            {item.quoteId ? (
              <Link
                href={ADMIN_ROUTES.quotes.detail(item.quoteId)}
                className="text-accent-text hover:underline"
              >
                <CodeText>{L.number(item.number)}</CodeText>
              </Link>
            ) : (
              <CodeText>{L.number(item.number)}</CodeText>
            )}{" "}
            · <span className="tabular-nums">{L.cartons(item.cartons)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
