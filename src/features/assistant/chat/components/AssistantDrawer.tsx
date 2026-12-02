"use client";

import { useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { Notice } from "@/components/shared/Notice";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../chat-errors";
import { useSendQuestion } from "../send";
import { ChatComposer } from "./ChatComposer";
import { ChatThread } from "./ChatThread";
import { ConversationList } from "./ConversationList";
import { RecentErrors } from "./RecentErrors";
import { TodayPanel } from "./TodayPanel";

import type { RecentError } from "../recent-errors";
import type { StreamAsk } from "../send";
import type { Capabilities } from "../../types";

const L = ASSISTANT_CHAT_LABELS;
const TOP_BUTTON = "h-8 rounded-(--r-md) text-[0.8125rem]";

export interface AssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Gate đọc (cờ + `assistant-conversations:READ`) — đã tính ở launcher. */
  canRead: boolean;
  /** Gate hỏi / chấm (`assistant-conversations:CREATE`). Backend phải re-check. */
  canAsk: boolean;
  capabilities: Capabilities | undefined;
  recentErrors: readonly RecentError[];
  streamAsk?: StreamAsk;
}

/**
 * Drawer trợ lý (`SlideOverPanel`): màn đầu (Hôm nay, hội thoại có phân trang, Lỗi gần đây) và màn hội thoại (lịch sử +
 * lượt đang gửi). Ô hỏi cố định ở đáy; thiếu quyền hỏi → chỉ xem.
 */
export function AssistantDrawer(props: AssistantDrawerProps) {
  const { open, onClose, canRead, canAsk, capabilities } = props;
  const [view, setView] = useState<"home" | "chat">("home");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const sending = useSendQuestion({
    streamAsk: props.streamAsk,
    onConversation: setConversationId,
  });
  const enabled = open && canRead;

  const ask = async (text: string) => {
    setView("chat");
    return (await sending.send(conversationId, text)) !== null;
  };
  const openConversation = (id: string | null) => {
    sending.clearError();
    setConversationId(id);
    setView("chat");
  };

  return (
    <SlideOverPanel
      open={open}
      onClose={() => {
        // Đóng drawer → dừng stream đang chạy (không treo kết nối, không cập nhật màn đã đóng)
        sending.cancel();
        onClose();
      }}
      title={L.drawerTitle}
      subtitle={
        capabilities ? L.quota(capabilities.askedToday, capabilities.dailyLimit) : L.drawerSubtitle
      }
      footer={
        canAsk ? (
          <ChatComposer pending={sending.pending} onSend={ask} />
        ) : (
          <p className="text-ink-secondary text-[0.75rem]">{L.composer.readOnly}</p>
        )
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          {view === "chat" ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setView("home")}
              className={TOP_BUTTON}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              {L.backToList}
            </Button>
          ) : (
            <span />
          )}
          {canAsk && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sending.pending}
              onClick={() => openConversation(null)}
              className={TOP_BUTTON}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {L.newConversation}
            </Button>
          )}
        </div>
        {view === "chat" ? (
          <>
            <ChatThread
              conversationId={conversationId}
              enabled={enabled}
              canAsk={canAsk}
              sending={sending}
              onAsk={(question) => void ask(question)}
            />
            {sending.error !== null && (
              <Notice tone="danger" live>
                {chatErrorMessage(sending.error, capabilities)}
              </Notice>
            )}
          </>
        ) : (
          <>
            <TodayPanel enabled={enabled} />
            <section aria-label={L.conversations} className="space-y-2">
              <h3 className="text-ink-primary text-[0.8125rem] font-semibold">{L.conversations}</h3>
              <ConversationList enabled={enabled} onSelect={openConversation} />
            </section>
            <RecentErrors errors={props.recentErrors} enabled={enabled} />
          </>
        )}
      </div>
    </SlideOverPanel>
  );
}
