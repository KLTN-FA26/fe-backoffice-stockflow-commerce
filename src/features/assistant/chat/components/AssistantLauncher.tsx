"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";

import { ASSISTANT_ERROR_CODES, ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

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
 * - Stream: `streamAsk` (prop, mặc định `defaultStreamAsk` của `stream-slot.ts`). Chế độ mock cũng đi stream thật qua
 *   route BFF (route trả SSE mock, quyết định 7) — demo mock thấy "Đang tra …" như BE thật.
 */
export function AssistantLauncher({ streamAsk = defaultStreamAsk }: { streamAsk?: StreamAsk }) {
  // Backend phải re-check
  const canRead = useAssistantGate(ASSISTANT_PERMISSIONS.conversationsRead);
  const canAsk = useAssistantGate(
    ASSISTANT_PERMISSIONS.conversationsRead,
    ASSISTANT_PERMISSIONS.conversationsCreate,
  );
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const capabilities = useCapabilities(canRead && open);
  const recentErrors = useRecentErrors(canRead);

  if (!canRead || errorCodeOf(capabilities.error) === ASSISTANT_ERROR_CODES.disabled) return null;

  return (
    <>
      <motion.button
        ref={buttonRef}
        type="button"
        aria-label={L.launcher}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        initial={reduce ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: FADE_S }}
        // Tab nửa viên dính mép phải, giữa chiều cao: không che phân trang góc dưới phải của trang danh sách
        // (`DataTable stickyHeader` đặt chân bảng sát đáy màn) và không đè `RoleSwitcher` ở chế độ mock. Rộng 24px:
        // chỉ lấn ~8px vào lề nội dung `<main p-4>`, vẫn đủ vùng bấm tối thiểu 24×24 (WCAG 2.5.8).
        className="border-border-default dark:border-border-strong bg-bg-surface text-ink-primary hover:bg-bg-muted focus-visible:ring-brand fixed top-1/2 right-0 z-(--z-floating) flex h-11 w-6 -translate-y-1/2 items-center justify-center rounded-l-full border border-r-0 shadow-[var(--sh-md)] transition-colors focus-visible:ring-2 focus-visible:outline-none print:hidden"
      >
        <Sparkles className="text-dot-info size-3.5" aria-hidden="true" />
      </motion.button>
      <AssistantDrawer
        open={open}
        onClose={() => {
          setOpen(false);
          // Drawer không có Trigger của Radix → trả focus về nút mở (bàn phím đi tiếp từ đây)
          requestAnimationFrame(() => buttonRef.current?.focus());
        }}
        canRead={canRead}
        canAsk={canAsk}
        capabilities={capabilities.data}
        recentErrors={recentErrors}
        streamAsk={streamAsk}
      />
    </>
  );
}
