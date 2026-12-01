import { ASSISTANT_LIMITS } from "@/constants/assistant";
import { ASSISTANT_LABELS, ASSISTANT_SEVERITY_LABELS } from "@/constants/labels-assistant";
import { ASSISTANT_WORK_QUEUE_LABELS as L } from "@/constants/labels-assistant-slots";

import { formatDateTime } from "@/lib/format/date";

import { ToneDot } from "@/components/shared/column-helpers";
import { DetailPanel } from "@/components/shared/DetailPanel";

import { labelOf, safeAdminHref, sectionCount, severityTone } from "../../../selectors";
import { AssistantLink } from "../../AssistantLink";

import type { WorkQueueSection } from "../../../types";

/**
 * Một section của hàng việc (contract §3.1): tiêu đề, số lượng (`count=null` → không số), chấm mức độ, tối đa 5 dòng,
 * "Xem tất cả" chỉ khi `href` là màn back office. Section `failed` → "Không tải được phần này", không bao giờ hiện 0.
 */
export function WorkQueueSectionCard({ section }: { section: WorkQueueSection }) {
  const count = sectionCount(section);
  const viewAll = safeAdminHref(section.href);
  const items = section.items.slice(0, ASSISTANT_LIMITS.workQueueItems);
  return (
    <DetailPanel
      title={section.title}
      count={count ?? undefined}
      description={
        <ToneDot
          tone={severityTone(section.severity)}
          label={labelOf(ASSISTANT_SEVERITY_LABELS, section.severity)}
        />
      }
      actions={
        viewAll ? (
          <AssistantLink href={viewAll} className="text-xs font-medium">
            {ASSISTANT_LABELS.viewAll}
          </AssistantLink>
        ) : undefined
      }
    >
      {section.failed ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{ASSISTANT_LABELS.failedSection}</p>
      ) : items.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{L.empty}</p>
      ) : (
        <ul className="divide-y divide-(--table-line)">
          {items.map((item, index) => (
            <li key={`${item.label}-${index}`} className="py-2 first:pt-0 last:pb-0">
              <AssistantLink
                href={item.href}
                className="text-ink-primary block truncate text-[0.8125rem] font-medium"
              >
                {item.label}
              </AssistantLink>
              {(item.detail || item.at) && (
                <p className="text-ink-tertiary truncate text-xs">
                  {[item.detail, item.at ? formatDateTime(item.at) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </DetailPanel>
  );
}
