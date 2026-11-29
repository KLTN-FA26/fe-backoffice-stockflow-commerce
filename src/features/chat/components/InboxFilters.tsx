"use client";

import {
  CHAT_CONVERSATION_STATUSES,
  CHAT_INBOX_SCOPE_LABELS,
  CHAT_STATUS_LABELS,
} from "@/constants";
import { CHAT_READ_SCOPE_LABELS } from "@/constants/labels-chat";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { FilterChip } from "@/components/backoffice/FilterSelect";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { Button } from "@/components/ui/button";

import type { ChatConversationStatus } from "@/constants";
import type { InboxFiltersState } from "./useInboxFilters";

const SELECT =
  "border-border-default bg-bg-surface h-10 rounded-[var(--control-radius)] border px-2 text-[0.8125rem] data-[size=default]:h-10";

/** Đại diện cho "đang mở (mặc định)" = status null — SelectItem không nhận value rỗng. */
const DEFAULT_STATUS = "__default__";

const toStatus = (value: string): ChatConversationStatus | null =>
  CHAT_CONVERSATION_STATUSES.find((status) => status === value) ?? null;

/**
 * Bộ lọc hộp thư: phạm vi (tất cả — chỉ người giám sát — / của tôi / hàng chờ / quá hạn), chưa đọc, trạng thái; khách
 * (từ liên kết "Mở chat") và "Khách đang chờ trả lời" (từ ô việc) hiện thành chip bỏ được.
 */
export function InboxFilters({ filters }: { filters: InboxFiltersState }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* BO-UX-47: a toggle group (aria-pressed) — it filters this list in place, it does not switch tab panels. */}
      <div role="group" aria-label="Phạm vi" className="flex gap-1">
        {filters.scopes.map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            aria-pressed={filters.scope === value}
            variant={filters.scope === value ? "default" : "outline"}
            onClick={() => filters.setScope(value)}
          >
            {CHAT_INBOX_SCOPE_LABELS[value]}
          </Button>
        ))}
      </div>
      <Button
        type="button"
        size="sm"
        aria-pressed={filters.unread}
        variant={filters.unread ? "default" : "outline"}
        onClick={() => filters.setUnread(!filters.unread)}
      >
        {CHAT_READ_SCOPE_LABELS.unreadOnly}
      </Button>
      <Select
        value={filters.status ?? DEFAULT_STATUS}
        onValueChange={(next) => filters.setStatus(next === DEFAULT_STATUS ? null : toStatus(next))}
      >
        <SelectTrigger aria-label="Trạng thái" className={SELECT}>
          <SelectValue />
        </SelectTrigger>
        <TitledSelectContent title="Trạng thái">
          <SelectItem value={DEFAULT_STATUS}>Đang mở (mặc định)</SelectItem>
          {CHAT_CONVERSATION_STATUSES.map((value) => (
            <SelectItem key={value} value={value}>
              {CHAT_STATUS_LABELS[value]}
            </SelectItem>
          ))}
        </TitledSelectContent>
      </Select>
      {filters.awaitingReply && (
        <FilterChip
          label={CHAT_READ_SCOPE_LABELS.awaitingReplyChip}
          onClear={filters.clearAwaitingReply}
        >
          <span>{CHAT_READ_SCOPE_LABELS.awaitingReply}</span>
        </FilterChip>
      )}
      {filters.customerId && (
        <FilterChip label={CHAT_READ_SCOPE_LABELS.customerChip} onClear={filters.clearCustomer}>
          <CustomerName id={filters.customerId} link={false} />
        </FilterChip>
      )}
    </div>
  );
}
