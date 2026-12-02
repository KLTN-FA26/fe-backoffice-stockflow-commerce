"use client";

import { useEffect, useState } from "react";
import { ArrowDown } from "lucide-react";

import { CHAT_A11Y_LABELS } from "@/constants";
import { CHAT_LIST_LABELS, CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { useAuthStore } from "@/lib/auth";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../../mutations";
import { useGapMessages, useOlderMessages } from "../../queries";
import { hasMessageGap, mergeMessages } from "../../selectors";
import { buildTimeline } from "../../timeline";
import { useChatScroll, useNewMessageAnnouncer } from "../../use-chat-scroll";

import { MessageBubble } from "./MessageBubble";
import { DaySeparator, MergedHistory, SeenMarker, SystemEventLine } from "./TimelineMarkers";

import type { ChatLogEntry, ChatMergedFrom, ChatMessagePage, ChatReadMarker } from "../../schemas";
import type { QuoteGate } from "../ChatCardView";

/**
 * The thread's timeline (§4.2 `Timeline`): the newest page (socket / poll) + older pages loaded on demand (merged by
 * `seq`), interleaved with the log, day separators, the seen marker and merged-history blocks by `buildTimeline`.
 * Sticks to the bottom while there; keeps the position when older messages load. BO-UX-46: the scroll area takes
 * keyboard focus, and new messages of others are read out through a hidden `aria-live` log.
 */
export function Timeline({
  conversationId,
  latest,
  events,
  readMarkers,
  mergedFrom,
  quoteGate,
}: {
  conversationId: string;
  latest: ChatMessagePage;
  events: readonly ChatLogEntry[];
  readMarkers: readonly ChatReadMarker[] | null | undefined;
  mergedFrom: readonly ChatMergedFrom[] | null | undefined;
  quoteGate: QuoteGate;
}) {
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  const [anchor, setAnchor] = useState<number | null>(null);
  const older = useOlderMessages(conversationId, anchor);
  const slid = anchor !== null && !!older.data && (latest.items[0]?.seq ?? 0) > anchor;
  const gap = useGapMessages(conversationId, anchor === null ? null : anchor - 1, slid);
  const items = mergeMessages(latest.items, [
    ...(older.data?.pages ?? []).map((page) => page.items),
    ...(gap.data?.pages ?? []).map((page) => page.items),
  ]);
  const holey = slid && hasMessageGap(items);
  const { hasNextPage, isFetching, isError: gapFailed, fetchNextPage } = gap;
  // A failing page keeps `hasNextPage` true: without `!gapFailed` this would refire forever ("Thử lại" retries)
  useEffect(() => {
    if (holey && hasNextPage && !isFetching && !gapFailed) void fetchNextPage();
  }, [holey, hasNextPage, isFetching, gapFailed, fetchNextPage]);
  const newest = items[items.length - 1];
  const announcements = useNewMessageAnnouncer(newest, meId);
  const { listRef, onScroll, unseen, jumpToBottom, rememberHeight } = useChatScroll<HTMLDivElement>(
    newest?.seq ?? 0,
    items[0]?.seq ?? 0,
    !!meId && newest?.senderId === meId,
  );
  const loading = anchor !== null && (older.isPending || older.isFetchingNextPage);
  const hasOlder = anchor === null ? latest.nextBefore != null : loading || !!older.hasNextPage;
  const loadOlder = () => {
    rememberHeight();
    if (anchor === null) setAnchor(latest.nextBefore ?? null);
    else void older.fetchNextPage();
  };
  const timeline = buildTimeline(items, events, readMarkers, mergedFrom);

  return (
    <div className="relative min-h-0">
      <div
        role="log"
        aria-live="polite"
        aria-label={CHAT_A11Y_LABELS.newMessagesLog}
        className="sr-only"
      >
        {announcements.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      <div
        ref={listRef}
        onScroll={onScroll}
        role="region"
        aria-label={CHAT_A11Y_LABELS.messageRegion}
        tabIndex={0}
        className="focus-visible:ring-border-strong h-full overflow-y-auto focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
      >
        <ol
          aria-label={CHAT_A11Y_LABELS.messageList}
          className="flex flex-col gap-1.5 px-4 py-3 @2xl/pane:px-6"
        >
          {anchor !== null && (older.isError || gap.isError) && (
            <li className="text-danger flex flex-wrap items-center justify-center gap-2 text-xs">
              {chatErrorMessage(older.error ?? gap.error)}
              <Button
                size="sm"
                variant="outline"
                onClick={() => void (older.isError ? older.refetch() : gap.refetch())}
              >
                {CHAT_LIST_LABELS.retry}
              </Button>
            </li>
          )}
          {hasOlder && !older.isError && (
            <li className="self-center">
              <Button size="sm" variant="outline" disabled={loading} onClick={loadOlder}>
                {loading ? CHAT_THREAD_LABELS.loadingOlder : CHAT_THREAD_LABELS.loadOlder}
              </Button>
            </li>
          )}
          {timeline.length === 0 && (
            <li className="text-ink-tertiary self-center text-[0.8125rem]">
              {CHAT_THREAD_LABELS.noMessages}
            </li>
          )}
          {timeline.map((item) => {
            if (item.kind === "day") return <DaySeparator key={item.key} label={item.label} />;
            if (item.kind === "event")
              return <SystemEventLine key={item.key} text={item.text} at={item.at} />;
            if (item.kind === "seen") return <SeenMarker key={item.key} at={item.at} />;
            if (item.kind === "merged")
              return <MergedHistory key={item.key} source={item.source} />;
            return <MessageBubble key={item.key} message={item.message} quoteGate={quoteGate} />;
          })}
        </ol>
      </div>
      {unseen && (
        <Button
          size="sm"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-md"
          aria-label={CHAT_A11Y_LABELS.jumpToNewAria}
          onClick={jumpToBottom}
        >
          {CHAT_A11Y_LABELS.jumpToNew} <ArrowDown aria-hidden className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
