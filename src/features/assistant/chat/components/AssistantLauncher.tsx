"use client";

import { useState } from "react";
import { cn } from "cn";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";

import { ASSISTANT_ERROR_CODES, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { useIsMock } from "@/providers/app-providers";

import { useAssistantGate } from "../../gate";
import { useCapabilities } from "../../queries";
import { errorCodeOf } from "../../selectors";
import { useRecentErrors } from "../recent-errors";
import { defaultStreamAsk } from "../stream-slot";
import { AssistantDrawer } from "./AssistantDrawer";

import type { StreamAsk } from "../send";

const L = ASSISTANT_CHAT_LABELS;
const FADE_S = 0.15;

/**
 * Nút nổi mở khung chat trợ lý (kế hoạch v2 §4 FE-6), gắn cạnh `<RoleSwitcher />` trong `app/admin/layout.tsx`.
 *
 * - Cờ `ASSISTANT_UI` tắt hoặc thiếu `assistant-conversations:READ` → không render gì, không lệnh mạng, không interceptor.
 *   Backend phải re-check (mọi endpoint chat có `@RequiresPermission`).
 * - Mở drawer mới gọi `/capabilities`; 503 `ASSISTANT_DISABLED` → ẩn nút.
 * - Gắn interceptor chỉ quan sát cho "Lỗi gần đây" (`useRecentErrors`), gỡ khi unmount.
 * - Stream: `streamAsk` (prop, mặc định `defaultStreamAsk` của `stream-slot.ts`); chế độ mock luôn hỏi thường.
 */
export function AssistantLauncher({ streamAsk = defaultStreamAsk }: { streamAsk?: StreamAsk }) {
  // Backend phải re-check
  const canRead = useAssistantGate(ASSISTANT_PERMISSIONS.conversationsRead);
  const canAsk = useAssistantGate(
    ASSISTANT_PERMISSIONS.conversationsRead,
    ASSISTANT_PERMISSIONS.conversationsCreate,
  );
  const isMock = useIsMock();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const capabilities = useCapabilities(canRead && open);
  const recentErrors = useRecentErrors(canRead);

  if (!canRead || errorCodeOf(capabilities.error) === ASSISTANT_ERROR_CODES.disabled) return null;

  return (
    <>
      <motion.button
        type="button"
        aria-label={L.launcher}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        initial={reduce ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: FADE_S }}
        className={cn(
          "border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted focus-visible:ring-border-strong fixed right-4 z-(--z-floating) flex size-11 items-center justify-center rounded-full border shadow-[var(--sh-lg)] transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none print:hidden",
          // RoleSwitcher (chỉ ở mock) chiếm góc dưới phải → nút đứng trên nó
          isMock ? "bottom-16" : "bottom-4",
        )}
      >
        <Sparkles className="text-dot-info size-4" aria-hidden="true" />
      </motion.button>
      <AssistantDrawer
        open={open}
        onClose={() => setOpen(false)}
        canRead={canRead}
        canAsk={canAsk}
        capabilities={capabilities.data}
        recentErrors={recentErrors}
        streamAsk={isMock ? undefined : streamAsk}
      />
    </>
  );
}
