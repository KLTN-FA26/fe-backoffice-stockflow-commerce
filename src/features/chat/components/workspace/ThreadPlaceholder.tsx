import { MessagesSquare } from "lucide-react";

import { CHAT_SHORTCUT_LABELS, CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";
import { EmptyState } from "@/components/shared/EmptyState";

/** `/admin/chat` with no thread selected (§4.2 `ThreadPlaceholder`). */
export function ThreadPlaceholder() {
  return (
    <div className="grid h-full w-full place-items-center p-6">
      <EmptyState
        className="max-w-sm border-0 bg-transparent"
        icon={<MessagesSquare className="size-8" />}
        title={CHAT_THREAD_LABELS.placeholderTitle}
        description={`${CHAT_THREAD_LABELS.placeholderDescription} ${CHAT_SHORTCUT_LABELS.help}`}
      />
    </div>
  );
}
