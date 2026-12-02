"use client";

import { cn } from "cn";
import { Check } from "lucide-react";

import { CHAT_STATUS_LABELS } from "@/constants/labels-chat";
import { CHAT_MERGE_LABELS as L } from "@/constants/labels-chat-actions";
import { formatDate } from "@/lib/format/date";

import type { ChatConversation } from "../../schemas";

/**
 * D7 targets as one radio group (native radios kept for keyboard and screen readers, drawn as cards): subject, the
 * oldest marked, status and opening date in words.
 */
export function MergeCandidates({
  candidates,
  value,
  onChange,
}: {
  candidates: readonly ChatConversation[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-ink-secondary mb-1 text-xs font-medium">{L.target}</legend>
      {candidates.map((candidate, index) => (
        <label
          key={candidate.id}
          className={cn(
            "has-[:focus-visible]:ring-border-strong flex cursor-pointer items-start gap-2.5 rounded-[var(--r-md)] border px-3 py-2 text-[0.8125rem] has-[:focus-visible]:ring-2",
            value === candidate.id
              ? "border-brand bg-bg-subtle"
              : "border-border-default hover:bg-bg-subtle",
          )}
        >
          <input
            type="radio"
            name="merge-target"
            value={candidate.id}
            checked={value === candidate.id}
            onChange={() => onChange(candidate.id)}
            className="sr-only"
          />
          <span
            aria-hidden
            className={cn(
              "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
              value === candidate.id
                ? "border-brand bg-brand text-ink-inverse"
                : "border-border-strong",
            )}
          >
            {value === candidate.id && <Check className="size-3" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="text-ink-primary block truncate font-medium">
              {candidate.subject ?? candidate.customerName}
              {index === 0 && <span className="text-ink-tertiary font-normal"> · {L.oldest}</span>}
            </span>
            <span className="text-ink-tertiary block text-xs">
              {L.candidateMeta(
                CHAT_STATUS_LABELS[candidate.status],
                formatDate(candidate.createdAt),
              )}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
