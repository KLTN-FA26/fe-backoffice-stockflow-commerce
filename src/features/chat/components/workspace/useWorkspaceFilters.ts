"use client";

import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";

import { CHAT_CONVERSATION_STATUSES, CHAT_INBOX_SCOPES, CHAT_PERMISSIONS } from "@/constants";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
import { useCan } from "@/lib/auth";
import { useMyPermissions } from "@/lib/auth/me-permissions";
import { useWorkProfile } from "@/components/backoffice/work-profiles";

import type { ChatInboxScope } from "@/constants";
import type { InboxParams } from "../../api";

/** URL flags `unread=1` / `awaitingReply=1` (links of "Việc của bạn", §E2) — `true` is read too. */
const FLAG_ON = new Set(["1", "true"]);

const FILTERS = {
  scope: parseAsStringLiteral(CHAT_INBOX_SCOPES),
  // BE flag names (C-1), so links of the supervisor's work tiles (`?overdue=true`, `?unassigned=true`) open that view
  mine: parseAsBoolean,
  unassigned: parseAsBoolean,
  overdue: parseAsBoolean,
  // Kept for the lead's "Đã chuyển cấp" tile (`?status=ESCALATED`): shown as a chip, there is no status picker any more
  status: parseAsStringLiteral(CHAT_CONVERSATION_STATUSES),
  unread: parseAsString,
  awaitingReply: parseAsString,
  customerId: parseAsString,
  page: parseAsInteger.withDefault(1),
};

/** Scopes a link may still ask for though the bar has no tab for them (shown as a chip that clears them). */
// Owner decision 2026-12-04: no "Đã hẹn" view; a snoozed conversation comes back to "Của tôi" by itself at its time
const LINK_ONLY: readonly ChatInboxScope[] = ["mentions", "unassigned"];

/**
 * Inbox filters on the URL (nuqs, state-persistence.md), owner feedback 2026-12-04: at most three tabs and three quick
 * filters, nothing else on the bar.
 * - Tabs: "Của tôi"; "Chưa nhận" for whoever may take a queued conversation (`chat-conversations:UPDATE` claims,
 *   `chat-supervision:UPDATE` assigns); "Tất cả" only with `chat-supervision:READ` (HOP-DONG-API-1 §E3), whose default
 *   it is. `?scope=all` without it falls back to "Của tôi". UI-only: the BE returns only what the caller reads.
 * - Quick filters: "Chưa đọc" (`unread`), "Chờ tôi trả lời" (`awaitingReply`, D12.1: unanswered, not unread), "Quá hạn"
 *   (`overdue`, combined with the tab's flag). `?scope=overdue` of an old link reads as the quick filter.
 * - `awaitingReply` and `?customerId=` without a tab chosen send no scope flag, as before: each is a scope of its own.
 * - `?scope=mentions`, `?status=` and `?customerId=` still work from links, each shown as a chip; `?scope=snoozed`
 *   opens "Của tôi" (no "Đã hẹn" view: the "@" mark on a row says who was mentioned, a snooze ends by itself).
 * Permissions still loading → `ready=false`: the list waits instead of asking with the wrong scope.
 */
export function useWorkspaceFilters() {
  const { isSuccess: ready } = useMyPermissions();
  const supervises = useCan(CHAT_PERMISSIONS.superviseRead);
  const claims = useCan(CHAT_PERMISSIONS.update);
  const assigns = useCan(CHAT_PERMISSIONS.supervise);
  const { profile } = useWorkProfile();
  const [url, setUrl] = useQueryStates(FILTERS);
  const tabs: readonly ChatInboxScope[] = [
    "mine",
    ...(claims || assigns ? (["unassigned"] as const) : []),
    ...(supervises ? (["all"] as const) : []),
  ];
  const defaultScope: ChatInboxScope = supervises ? "all" : "mine";
  const fromUrl: ChatInboxScope | null =
    url.scope && url.scope !== "overdue"
      ? url.scope
      : url.mine
        ? "mine"
        : url.unassigned
          ? "unassigned"
          : null;
  const requested =
    fromUrl && (tabs.includes(fromUrl) || LINK_ONLY.includes(fromUrl)) ? fromUrl : null;
  const customerId = url.customerId || null;
  const awaitingReply = url.awaitingReply !== null && FLAG_ON.has(url.awaitingReply);
  const unread = url.unread !== null && FLAG_ON.has(url.unread);
  const overdue = url.overdue === true || url.scope === "overdue";
  // Hardly any customer waits for the lead's own answer; what waits for the lead is what Sales hands up. A link that asks
  // for unanswered conversations keeps its own pill, so what narrows the list is always on show
  const leads = profile === "sales-lead" && !awaitingReply;
  const escalated = url.status === "ESCALATED";
  const scope: ChatInboxScope = requested ?? defaultScope;
  const sentScope: ChatInboxScope =
    requested ?? (customerId || awaitingReply ? "all" : defaultScope);
  const params: InboxParams = {
    scope: sentScope,
    status: url.status ? [url.status] : undefined,
    unread: unread || undefined,
    awaitingReply: awaitingReply || undefined,
    overdue: overdue || undefined,
    customerId: customerId ?? undefined,
    page: Math.max(0, url.page - 1),
    size: CHAT_WORKSPACE_LIMITS.listPageSize,
  };
  const noFlags = { mine: null, unassigned: null };
  // An old `?scope=overdue` turns into the flag as soon as anything else is chosen
  const keepOverdue = { overdue: overdue ? true : null };

  return {
    ready,
    tabs,
    /** The tab shown pressed. */
    scope,
    /** A scope a link asked for that has no tab here (Được nhắc, Đã hẹn, …), shown as a chip; else `null`. */
    linkScope: requested && !tabs.includes(requested) ? requested : null,
    /** The status a link asked for, as a chip; `null` when the lead's own quick filter already says it. */
    status: leads && escalated ? null : url.status,
    /** "Chờ quản lý xử lý" for the lead, in the place of "Chờ tôi trả lời"; `null` for everyone else. */
    escalated: leads ? escalated : null,
    unread,
    awaitingReply,
    overdue,
    customerId,
    page: url.page,
    params,
    /** Something narrows the list beyond the default tab (the "no match" empty state, not "no data"). */
    filtered:
      scope !== defaultScope || unread || awaitingReply || overdue || !!url.status || !!customerId,
    setScope: (value: ChatInboxScope) =>
      void setUrl({
        ...noFlags,
        ...keepOverdue,
        scope: value === defaultScope && !customerId && !awaitingReply ? null : value,
        page: 1,
      }),
    setUnread: (on: boolean) => void setUrl({ unread: on ? "1" : null, page: 1 }),
    setAwaitingReply: (on: boolean) => void setUrl({ awaitingReply: on ? "1" : null, page: 1 }),
    setEscalated: (on: boolean) => void setUrl({ status: on ? "ESCALATED" : null, page: 1 }),
    setOverdue: (on: boolean) =>
      void setUrl({
        overdue: on ? true : null,
        scope: url.scope === "overdue" ? null : url.scope,
        page: 1,
      }),
    clearLinkScope: () => void setUrl({ ...noFlags, ...keepOverdue, scope: null, page: 1 }),
    clearStatus: () => void setUrl({ status: null, page: 1 }),
    clearCustomer: () => void setUrl({ customerId: null, page: 1 }),
    setPage: (next: number) => void setUrl({ page: next }),
    reset: () =>
      void setUrl({
        ...noFlags,
        scope: null,
        overdue: null,
        status: null,
        unread: null,
        awaitingReply: null,
        customerId: null,
        page: 1,
      }),
  };
}

export type WorkspaceFilters = ReturnType<typeof useWorkspaceFilters>;
