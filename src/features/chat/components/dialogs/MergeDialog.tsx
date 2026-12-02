"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES } from "@/constants";
import { CHAT_MERGE_LABELS as L } from "@/constants/labels-chat-actions";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";

import { chatErrorMessage, useChatFailure } from "../../mutations";
import { useMergeConversation } from "../../mutations-workspace";
import { useMergeCandidates } from "../../queries-workspace";
import { sortedCandidates } from "../../selectors-workspace";

import { MergeCandidates } from "./MergeCandidates";

import type { ChatConversation } from "../../schemas";

function MergeForm({
  sourceId,
  candidates,
  onClose,
}: {
  sourceId: string;
  candidates: ChatConversation[];
  onClose: () => void;
}) {
  const router = useRouter();
  const merge = useMergeConversation();
  const failure = useChatFailure();
  // D7: the oldest preselected, so history accumulates in one place
  const [targetId, setTargetId] = useState(candidates[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <FormDialogBody
      title={L.title}
      description={L.description}
      submitLabel={L.submit}
      canSubmit={!!targetId}
      isPending={merge.isPending}
      error={error}
      onCancel={onClose}
      onSubmit={() =>
        merge.mutate(
          // BE (feat/chat-overhaul) keeps no merge note: none is asked for
          { id: sourceId, targetId },
          {
            onSuccess: (target) => {
              onClose();
              router.push(ADMIN_ROUTES.chat.detail(target.id));
            },
            onError: (failed) => setError(failure(failed)),
          },
        )
      }
    >
      <MergeCandidates candidates={candidates} value={targetId} onChange={setTargetId} />
      <div className="border-border-default bg-bg-subtle rounded-[var(--r-md)] border px-3 py-2">
        <p className="text-ink-primary text-xs font-semibold">{L.consequencesTitle}</p>
        <ul className="text-ink-secondary mt-1 list-disc space-y-0.5 pl-4 text-xs">
          {L.consequences.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </FormDialogBody>
  );
}

/**
 * D7 "Gộp vào…": the customer's other open conversations the caller may merge this one into, the oldest preselected,
 * the consequences listed (not reversible, O6). On success the workspace opens the surviving target.
 */
export function MergeDialog({
  conversationId,
  open,
  onOpenChange,
}: {
  conversationId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const candidates = useMergeCandidates(conversationId, open);
  const close = () => onOpenChange(false);
  const rows = candidates.data ? sortedCandidates(candidates.data) : null;
  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      {open &&
        (rows && rows.length > 0 ? (
          <MergeForm sourceId={conversationId} candidates={rows} onClose={close} />
        ) : (
          <FormDialogBody
            title={L.title}
            description={rows ? L.none : L.description}
            submitLabel={L.submit}
            canSubmit={false}
            isPending={candidates.isPending}
            error={candidates.isError ? chatErrorMessage(candidates.error) : null}
            onCancel={close}
            onSubmit={close}
          />
        ))}
    </FormDialog>
  );
}
