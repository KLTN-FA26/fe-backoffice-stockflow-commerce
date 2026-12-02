"use client";

import { useState } from "react";
import { ListChecks, PenLine } from "lucide-react";

import { ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS as L } from "@/constants/labels-assistant-slots";

import { Button } from "@/components/ui/button";

import { useAssistantGate } from "../../../gate";
import { useDraftReply, useSummarizeChat } from "../../../mutations";
import { assistantErrorMessage, isAssistantOff } from "../../../selectors";
import { DraftDialog } from "../../DraftDialog";
import { ChatSummaryLists } from "./ChatSummaryLists";
import { ChatToolButton } from "./ChatToolButton";
import { ReplyInstruction, instructionTooLong } from "./ReplyInstruction";

export interface ChatAssistantToolsProps {
  conversationId: string;
  /** Người xem được trả lời khách (chế độ `reply` của ô soạn) — mới có "Đưa vào ô nhập". */
  canInsert: boolean;
  /** Chèn chữ vào ô trả lời khách; không tự gửi — Sale sửa rồi bấm gửi bằng nút có sẵn. */
  onInsert: (text: string) => void;
}

/**
 * Hai việc của trợ lý trong chat với khách (contract §1.2, §1.3): "Soạn trả lời" (nháp cho khách, có ô hướng dẫn ≤ 300)
 * và "Tóm tắt" (cho nhân viên). Không gửi gì: nháp chỉ sao chép hoặc đưa vào ô nhập. Tóm tắt đọc cả ghi chú nội bộ nên
 * KHÔNG có "Đưa vào ô nhập" — tránh lọt ghi chú nội bộ sang tin gửi khách.
 */
export function ChatAssistantTools({
  conversationId,
  canInsert,
  onInsert,
}: ChatAssistantToolsProps) {
  // Backend phải re-check: `@RequiresPermission(chat-conversations:READ)` + quyền mở hội thoại
  const enabled = useAssistantGate(ASSISTANT_PERMISSIONS.chatDrafts);
  const reply = useDraftReply();
  const summary = useSummarizeChat();
  const [open, setOpen] = useState<"reply" | "summary" | null>(null);
  const [instruction, setInstruction] = useState("");
  if (!enabled) return null;
  // 503 ASSISTANT_UNAVAILABLE ở một trong hai lệnh → trợ lý đang tắt, khoá cả hai nút
  const off = isAssistantOff(reply.error) || isAssistantOff(summary.error);
  const close = (next: boolean) => {
    if (!next) setOpen(null);
  };
  const generateReply = () => {
    const trimmed = instruction.trim();
    reply.mutate({ conversationId, input: { instruction: trimmed || undefined } });
  };
  const generateSummary = () => summary.mutate({ conversationId });

  return (
    <div role="group" aria-label={L.group} className="flex flex-wrap items-center gap-2">
      <ChatToolButton icon={PenLine} label={L.reply} off={off} onClick={() => setOpen("reply")} />
      <ChatToolButton
        icon={ListChecks}
        label={L.summary}
        off={off}
        onClick={() => {
          setOpen("summary");
          if (!summary.data && !summary.isPending) generateSummary();
        }}
      />
      <DraftDialog
        open={open === "reply"}
        onOpenChange={close}
        title={L.replyTitle}
        description={L.replyDescription}
        draft={reply.data?.draft ?? null}
        isPending={reply.isPending}
        error={reply.error ? assistantErrorMessage(reply.error) : null}
        onGenerate={generateReply}
        canGenerate={!instructionTooLong(instruction)}
        controls={<ReplyInstruction value={instruction} onChange={setInstruction} />}
        extraActions={
          canInsert
            ? (text) => (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={text.trim().length === 0}
                  onClick={() => {
                    onInsert(text);
                    setOpen(null);
                  }}
                  // Trong hộp thoại (portal) `--action-radius` ra 4px — dùng thẳng bán kính 8px như nút hành động
                  className="rounded-(--r-md)"
                >
                  {L.insert}
                </Button>
              )
            : undefined
        }
      />
      <DraftDialog
        open={open === "summary"}
        onOpenChange={close}
        title={L.summaryTitle}
        description={L.summaryDescription}
        draft={summary.data?.summary ?? null}
        isPending={summary.isPending}
        error={summary.error ? assistantErrorMessage(summary.error) : null}
        onGenerate={generateSummary}
        controls={summary.data ? <ChatSummaryLists summary={summary.data} /> : undefined}
      />
    </div>
  );
}
