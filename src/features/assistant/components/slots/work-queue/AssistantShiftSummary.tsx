"use client";

import { ASSISTANT_LABELS, ASSISTANT_SEVERITY_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_WORK_QUEUE_LABELS as L } from "@/constants/labels-assistant-slots";

import { Skeleton } from "@/components/shared/Skeleton";

import { labelOf, safeAdminHref, sectionCount, severityTone } from "../../../selectors";
import { AssistantChip } from "../../AssistantChip";
import { AssistantLink } from "../../AssistantLink";
import { useVisibleWorkQueue } from "./use-visible-work-queue";

import type { WorkQueueSection } from "../../../types";

/** Một ô của dải: chấm mức độ + tên + số (section lỗi / không đếm → không số), link "Xem tất cả" khi href an toàn. */
function SectionPill({ section }: { section: WorkQueueSection }) {
  const count = sectionCount(section);
  const label = section.failed
    ? `${section.title}: ${ASSISTANT_LABELS.failedSection}`
    : count === null
      ? section.title
      : `${section.title} ${count}`;
  return (
    <li className="shrink-0" title={labelOf(ASSISTANT_SEVERITY_LABELS, section.severity)}>
      <AssistantLink href={safeAdminHref(section.href)} className="rounded-(--r-sm)">
        <AssistantChip
          tone={section.failed ? "muted" : severityTone(section.severity)}
          label={label}
        />
        {/* Mức độ không chỉ nói bằng màu chấm */}
        <span className="sr-only">{`, ${labelOf(ASSISTANT_SEVERITY_LABELS, section.severity)}`}</span>
      </AssistantLink>
    </li>
  );
}

/** Chiều cao + lề của dải — khung chờ dùng ĐÚNG lớp này để khi có dữ liệu bản đồ không nhảy lần thứ hai. */
export const SHIFT_STRIP_CLASS = "mb-2 h-8";

/**
 * Tóm tắt đầu ca trên sơ đồ kho (kế hoạch v2 §1b; contract §3.1 với `warehouse` = tiền tố mã kho của URL — "a code
 * prefix, any case"). Biến thể GỌN: một dải cao cố định `h-8` (chấm + tên + số mỗi section, cuộn ngang khi dài). Không
 * sửa `features/warehouse-map`. Chủ dự án chấp nhận dải đẩy bản đồ khoảng 40px khi bật cờ (AI-FE-D-answers §3):
 * - đang tải → `Skeleton` cùng chiều cao dải (`SHIFT_STRIP_CLASS`);
 * - cờ tắt / thiếu quyền / 403 / 404 `WAREHOUSE_NOT_FOUND` / lỗi khác / không section nào → không render gì, kể cả khung
 *   giữ chỗ (đang tải mà kết quả là ẩn thì bản đồ nhảy một lần — chấp nhận theo quyết định).
 */
export function AssistantShiftSummary({ prefix }: { prefix: string }) {
  const { query, hidden } = useVisibleWorkQueue(prefix);
  if (hidden || query.isError) return null;
  const title = L.shiftTitle(prefix);
  if (query.isPending)
    return (
      <Skeleton
        role="status"
        aria-busy="true"
        aria-label={L.loading}
        className={`${SHIFT_STRIP_CLASS} w-full rounded-(--r-sm)`}
      />
    );
  return (
    <section aria-label={title} className={`${SHIFT_STRIP_CLASS} flex min-w-0 items-center gap-3`}>
      {/* Không phải heading: dải đứng trước `h1` (sr-only) của trang bản đồ */}
      <p className="text-ink-primary shrink-0 text-[0.8125rem] font-semibold">{title}</p>
      <ul className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
        {query.data.sections.map((section) => (
          <SectionPill key={section.key} section={section} />
        ))}
      </ul>
    </section>
  );
}
