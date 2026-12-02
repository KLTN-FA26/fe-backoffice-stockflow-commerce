"use client";

import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";

import { CHAT_CONVERSATION_STATUSES, CHAT_INBOX_SCOPES, CHAT_PERMISSIONS } from "@/constants";
import { CHAT_SORTS, CHAT_WAITING_ON } from "@/constants/labels-chat-workspace";
import { CHAT_WORKSPACE_LIMITS } from "@/constants/numbers";
import { useCan } from "@/lib/auth";
import { useMyPermissions } from "@/lib/auth/me-permissions";

import type { ChatConversationStatus, ChatInboxScope } from "@/constants";
import type { ChatSort, ChatWaitingOn } from "@/constants/labels-chat-workspace";
import type { InboxParams } from "../../api";

/** URL flags `unread=1` / `awaitingReply=1` (links of "Việc của bạn", §E2) — `true` is read too. */
const FLAG_ON = new Set(["1", "true"]);

const FILTERS = {
  scope: parseAsStringLiteral(CHAT_INBOX_SCOPES),
  // BE flag names (C-1), so links of the supervisor's work tiles (`?overdue=true`, `?unassigned=true`) open that scope
  mine: parseAsBoolean,
  unassigned: parseAsBoolean,
  overdue: parseAsBoolean,
  status: parseAsStringLiteral(CHAT_CONVERSATION_STATUSES),
  waiting: parseAsArrayOf(parseAsStringLiteral(CHAT_WAITING_ON)),
  sort: parseAsStringLiteral(CHAT_SORTS),
  unread: parseAsString,
  awaitingReply: parseAsString,
  customerId: parseAsString,
  page: parseAsInteger.withDefault(1),
};

const FLAG_SCOPES = ["mine", "unassigned", "overdue"] as const;

/**
 * Inbox filters on the URL (nuqs, state-persistence.md): scope, status, waiting on, sort, unread, unanswered, customer.
 * - "Tất cả" only with `chat-supervision:READ` (HOP-DONG-API-1 §E3); others default to "Của tôi" and `?scope=all`
 *   falls back to it. UI-only: the BE returns only what the caller reads.
 * - `?scope=` wins; else the BE flags `mine` / `unassigned` / `overdue` = true.
 * - `awaitingReply=1` (D12.1: unanswered, not unread) and `?customerId=` without a scope send no scope flag, as before.
 * Permissions still loading → `ready=false`: the list waits instead of asking with the wrong scope.
 */
export function useWorkspaceFilters() {
  const { isSuccess: ready } = useMyPermissions();
  const supervises = useCan(CHAT_PERMISSIONS.superviseRead);
  const [url, setUrl] = useQueryStates(FILTERS);
  const scopes: readonly ChatInboxScope[] = supervises
    ? CHAT_INBOX_SCOPES
    : CHAT_INBOX_SCOPES.filter((scope) => scope !== "all");
  const defaultScope: ChatInboxScope = supervises ? "all" : "mine";
  const requested = url.scope ?? FLAG_SCOPES.find((flag) => url[flag] === true) ?? null;
  const customerId = url.customerId || null;
  const awaitingReply = url.awaitingReply !== null && FLAG_ON.has(url.awaitingReply);
  const fallbackScope: ChatInboxScope =
    (customerId || awaitingReply) && !requested ? "all" : defaultScope;
  const scope: ChatInboxScope = requested && scopes.includes(requested) ? requested : fallbackScope;
  const unread = url.unread !== null && FLAG_ON.has(url.unread);
  const waiting: ChatWaitingOn[] = url.waiting ?? [];
  const sort: ChatSort = url.sort ?? "PRIORITY";
  const params: InboxParams = {
    scope,
    status: url.status ? [url.status] : undefined,
    waitingOn: waiting.length ? waiting : undefined,
    unread: unread || undefined,
    awaitingReply: awaitingReply || undefined,
    customerId: customerId ?? undefined,
    sort,
    page: Math.max(0, url.page - 1),
    size: CHAT_WORKSPACE_LIMITS.listPageSize,
  };
  const noFlags = { mine: null, unassigned: null, overdue: null };
  const extraFilters =
    !!url.status || waiting.length > 0 || unread || awaitingReply || !!customerId;

  return {
    ready,
    scopes,
    scope,
    status: url.status,
    waiting,
    sort,
    unread,
    awaitingReply,
    customerId,
    page: url.page,
    params,
    /** Something narrows the list beyond the default scope (the "no match" empty state, not "no data"). */
    filtered: scope !== defaultScope || extraFilters,
    /** Filters of the "Bộ lọc" popover (the badge on its button). */
    filterCount: (url.status ? 1 : 0) + waiting.length + (unread ? 1 : 0) + (awaitingReply ? 1 : 0),
    setScope: (value: ChatInboxScope) =>
      void setUrl({
        ...noFlags,
        scope: value === defaultScope && !customerId && !awaitingReply ? null : value,
        page: 1,
      }),
    setSort: (value: ChatSort) =>
      void setUrl({ sort: value === "PRIORITY" ? null : value, page: 1 }),
    setStatus: (value: ChatConversationStatus | null) => void setUrl({ status: value, page: 1 }),
    setWaiting: (value: ChatWaitingOn[]) =>
      void setUrl({ waiting: value.length ? value : null, page: 1 }),
    setUnread: (on: boolean) => void setUrl({ unread: on ? "1" : null, page: 1 }),
    setAwaitingReply: (on: boolean) => void setUrl({ awaitingReply: on ? "1" : null, page: 1 }),
    clearCustomer: () => void setUrl({ customerId: null, page: 1 }),
    setPage: (next: number) => void setUrl({ page: next }),
    reset: () =>
      void setUrl({
        ...noFlags,
        scope: null,
        status: null,
        waiting: null,
        unread: null,
        awaitingReply: null,
        customerId: null,
        page: 1,
      }),
  };
}

export type WorkspaceFilters = ReturnType<typeof useWorkspaceFilters>;
