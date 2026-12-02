"use client";

import { useState } from "react";
import { Users } from "lucide-react";

import { CHAT_INTERNAL_REQUEST_LABELS as L } from "@/constants/labels-chat-actions";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";
import { formatDuration } from "@/lib/format/date";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { useChatFailure } from "../../mutations";
import { useWithdrawInternal } from "../../mutations-workspace";
import { useConversationRequests } from "../../queries-workspace";
import { shortName } from "../../selectors-workspace";
import { useNow } from "../workspace/use-now";

import type { InternalRequest } from "../../schemas";

/**
 * §4.2 `InternalRequestsBar`: the open internal questions of the thread — "Đang hỏi Quân · 2 giờ" — each withdrawable
 * by whoever the BE allows (`canWithdraw`: the asker, the agent in charge, a supervisor; D4).
 */
export function InternalRequestsBar({
  conversationId,
  enabled,
}: {
  conversationId: string;
  enabled: boolean;
}) {
  const requests = useConversationRequests(conversationId, enabled);
  const withdraw = useWithdrawInternal();
  const failure = useChatFailure();
  const now = useNow();
  const [pending, setPending] = useState<InternalRequest | null>(null);
  const open = (requests.data ?? []).filter((request) => request.status === "OPEN");
  if (open.length === 0) return null;
  return (
    <div className="border-border-default bg-warning/10 border-b px-5 py-2 @2xl/pane:px-7">
      <p className="sr-only">{L.barTitle}</p>
      <ul className="space-y-1">
        {open.map((request) => {
          const name = request.assignee.name ?? "";
          return (
            <li
              key={request.id}
              className="text-ink-primary flex items-center gap-2 text-[0.8125rem]"
            >
              <Users aria-hidden className="text-warning-ink size-3.5 shrink-0" />
              <span className="min-w-0 flex-1 truncate" title={request.question}>
                {L.asking(shortName(name) ?? name, null)} ·{" "}
                <span className="text-ink-secondary tabular-nums">
                  {CHAT_LIST_LABELS.waiting(formatDuration(now - Date.parse(request.askedAt)))}
                </span>
              </span>
              {request.canWithdraw && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => setPending(request)}
                >
                  {L.withdraw}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={!!pending}
        onOpenChange={(next) => !next && setPending(null)}
        title={L.withdrawTitle}
        description={L.withdrawDescription(pending?.assignee.name ?? "")}
        confirmLabel={L.withdraw}
        variant="default"
        loading={withdraw.isPending}
        closeOnConfirm={false}
        onConfirm={() =>
          pending &&
          withdraw.mutate(
            { id: conversationId, requestId: pending.id },
            { onSuccess: () => setPending(null), onError: (error) => toast.error(failure(error)) },
          )
        }
      />
    </div>
  );
}
