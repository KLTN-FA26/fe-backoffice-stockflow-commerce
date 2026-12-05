"use client";

import { Reply, X } from "lucide-react";

import { CHAT_DEAL_LABELS as L } from "@/constants/labels-chat-deal";

import { composerTag, quotedTextOf } from "../../selectors-deal";
import { useDealThread } from "./deal-thread";
import { DealTagText } from "./DealTag";

/**
 * Above the composer (owner decision 2026-12-05): "↩ Trả lời <deal> <quoted> ×" while quoting, else "Gắn: <deal> ×"
 * while a deal filter is on. "×" drops the quote, or the filter's deal for this message only. `blocked`: the words of
 * why it cannot go as typed (a note quoted in the reply tab).
 */
export function ComposerDealChip({ blocked }: { blocked?: string | null }) {
  const thread = useDealThread();
  if (!thread) return null;
  const tag = composerTag(thread);
  if (thread.reply)
    return (
      <div className="text-ink-secondary mb-1.5 flex min-w-0 items-center gap-2 text-xs">
        <Reply aria-hidden className="text-ink-tertiary size-3.5 shrink-0" />
        <span className="shrink-0">{L.replyTo}</span>
        {tag && <DealTagText name={tag.name} design={tag.design} />}
        <span className="min-w-0 truncate">{quotedTextOf(thread.reply)}</span>
        {blocked && <span className="text-warning-ink shrink-0 font-medium">{blocked}</span>}
        <DropButton label={L.dropReply} onClick={thread.dropReply} />
      </div>
    );
  if (!tag) return null;
  return (
    <div className="text-ink-secondary mb-1.5 flex items-center gap-2 text-xs">
      <span>{L.attach}</span>
      <DealTagText name={tag.name} design={tag.design} />
      <DropButton label={L.dropAttach} onClick={thread.dropTag} />
    </div>
  );
}

function DropButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="text-ink-tertiary hover:text-ink-primary hover:bg-bg-muted focus-visible:ring-border-strong ml-auto grid size-5 shrink-0 place-items-center rounded-(--r-sm) focus-visible:ring-2 focus-visible:outline-none"
    >
      <X aria-hidden className="size-3.5" />
    </button>
  );
}
