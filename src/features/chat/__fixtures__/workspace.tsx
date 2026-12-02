import { ChatWorkspace, ThreadPlaceholder } from "..";

/** The inbox as `/admin/chat` renders it: the workspace with no thread selected. */
export function ChatInbox() {
  return (
    <ChatWorkspace>
      <ThreadPlaceholder />
    </ChatWorkspace>
  );
}
