import {
  Activity,
  Camera,
  CalendarClock,
  CalendarX,
  ClipboardList,
  FileText,
  GitMerge,
  MessageSquareWarning,
  Palette,
  Tags,
  Warehouse,
} from "lucide-react";

import { CHAT_NOTIFICATION_CATEGORY_LABELS } from "@/constants/labels-chat-actions";
import {
  NOTIFICATION_LABELS,
  ORDER_NOTIFICATION_CATEGORY_LABELS,
  QUOTE_FOLLOW_UP_NOTICE_LABELS,
  QUOTE_SALES_FOLLOW_UP_LABEL,
} from "@/constants/notifications";

import { formatDateTime } from "@/lib/format/date";

import { Badge } from "@/components/ui/badge";

import { isQuoteFollowUp, quoteFollowUpKind } from "../notice-kind";

import type { QuoteFollowUpKind } from "../notice-kind";
import type { Notification } from "../types";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const SEVERITY_STYLE: Record<Notification["severity"], string> = {
  INFO: "border-info/30 bg-info/10 text-accent-text",
  WARN: "border-warning/30 bg-warning/10 text-warning-ink",
  CRITICAL: "border-danger/30 bg-danger/10 text-danger",
};

/** CHAT-HOP-DONG D10: chat bells say they are chat; flow audit: order hand-off bells say they are the order's next step. */
const categoryLabel = (category: string): string | undefined =>
  CHAT_NOTIFICATION_CATEGORY_LABELS[category] ?? ORDER_NOTIFICATION_CATEGORY_LABELS[category];

/** BE-API L4–L7: order hand-off bells carry an icon so they read apart from chat and invoice notices at a glance. */
const CATEGORY_ICON: Readonly<Record<string, LucideIcon>> = {
  QUOTE_MERGE_ASK: GitMerge,
  PRINT_SAMPLE: Camera,
  SALES_FOLLOW_UP: Warehouse,
  ORDER_FLOW: ClipboardList,
  COST: Tags,
  PLATE: Palette,
  ORDER_PROGRESS: Activity,
  QUOTE: FileText,
};

/** HOP-DONG-API-A §2: quote follow-up notices read by kind first (expiring, expired, unanswered). */
const QUOTE_FOLLOW_UP_ICON: Readonly<Record<QuoteFollowUpKind, LucideIcon>> = {
  expiring: CalendarClock,
  expired: CalendarX,
  unanswered: MessageSquareWarning,
  unansweredAgain: MessageSquareWarning,
};

function tagOf(item: Notification): { label: string; Icon: LucideIcon | undefined } | null {
  const kind = quoteFollowUpKind(item);
  if (kind) return { label: QUOTE_FOLLOW_UP_NOTICE_LABELS[kind], Icon: QUOTE_FOLLOW_UP_ICON[kind] };
  if (isQuoteFollowUp(item)) return { label: QUOTE_SALES_FOLLOW_UP_LABEL, Icon: FileText };
  const label = categoryLabel(item.category);
  return label ? { label, Icon: CATEGORY_ICON[item.category] } : null;
}

function CategoryTag({ item }: { item: Notification }) {
  const tag = tagOf(item);
  if (!tag) return null;
  const { label, Icon } = tag;
  return (
    <span className="text-ink-tertiary flex items-center gap-1 text-xs">
      {Icon && <Icon aria-hidden className="size-3.5 shrink-0" />}
      {label}
    </span>
  );
}

export function NotificationItems({
  items,
  onSelect,
  itemAction,
}: {
  items: Notification[];
  onSelect: (item: Notification) => void;
  /**
   * Thao tác ngay trên một thông báo (vd "Gửi lại hoá đơn" trên thông báo hoá đơn chưa gửi được thư — audit r2 einvoice
   * M-1), do màn bọc cung cấp: feature thông báo không biết feature khác. Đặt NGOÀI nút mở thông báo (không lồng nút).
   */
  itemAction?: (item: Notification) => ReactNode;
}) {
  return (
    <ul aria-label={NOTIFICATION_LABELS.title} className="divide-border-default divide-y">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelect(item)}
            className={`hover:bg-bg-muted focus-visible:ring-border-strong flex w-full flex-col gap-1 px-3 py-3 text-left text-sm focus-visible:ring-2 focus-visible:outline-none ${item.read ? "" : "bg-info/5"}`}
          >
            <span className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                {/* Soát luồng: nhóm của thông báo — chat (D10) hoặc việc tiếp theo của đơn */}
                <Badge variant="outline" className={SEVERITY_STYLE[item.severity]}>
                  {NOTIFICATION_LABELS.severity[item.severity]}
                </Badge>
                <CategoryTag item={item} />
              </span>
              <span className="text-ink-tertiary text-xs tabular-nums">
                {formatDateTime(item.createdAt)}
              </span>
            </span>
            <span className="text-ink-primary flex items-center gap-2 font-medium">
              {!item.read && (
                <span aria-hidden className="bg-info size-1.5 shrink-0 rounded-full" />
              )}
              {item.title}
            </span>
            {item.body && (
              <span className="text-ink-secondary line-clamp-2 text-xs">{item.body}</span>
            )}
          </button>
          {itemAction?.(item)}
        </li>
      ))}
    </ul>
  );
}
