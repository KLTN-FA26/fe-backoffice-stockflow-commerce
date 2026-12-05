"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast as sonnerToast } from "sonner";

import { Button } from "@/components/ui/button";

import type { ReactNode } from "react";

/** Nút "việc kế tiếp" của toast: nhãn + đường dẫn dựng sẵn lúc tạo toast (không phụ thuộc trang đã bấm thao tác). */
export interface ToastActionSpec {
  label: string;
  href: string;
}

/** Id toast của sonner (sinh sẵn hoặc do người gọi đặt). */
type ToastId = string | number;

/** Tab đang ẩn — người dùng chưa thấy toast, đừng đếm ngược. */
function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(() => typeof document !== "undefined" && document.hidden);
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return hidden;
}

/**
 * Khung của toast có nút. Sonner tự đếm ngược chỉ dừng khi rê chuột (không dừng khi focus bàn phím) nên toast này giao
 * `duration: Infinity` cho sonner và tự đếm `durationMs` ở đây: dừng khi rê chuột, khi focus nằm trong toast (người dùng
 * đang Tab tới nút) và khi tab trình duyệt bị ẩn; hết thời gian còn lại thì đóng toast — đóng KHÔNG chuyển trang.
 * Đổi `key` (toast cùng id được tạo lại) → dựng lại khung, đếm lại từ đầu.
 */
export function ActionToastFrame({
  toastId,
  durationMs,
  children,
}: {
  toastId: ToastId;
  durationMs: number;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const hidden = useDocumentHidden();
  const paused = hovered || focused || hidden;
  const remaining = useRef(durationMs);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => sonnerToast.dismiss(toastId), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [paused, toastId]);

  return (
    <div
      className="w-full"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        // Focus chuyển giữa hai phần tử trong toast vẫn là "đang ở trong"
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      {children}
    </div>
  );
}

/**
 * Nút của toast: `router.push(href)` rồi đóng toast. Toast sống trong `ToastProvider` ở layout gốc nên nút vẫn dùng
 * được sau khi người dùng đã rời trang tạo ra toast — `href` đã dựng sẵn, không đọc hook của trang đó. Là `<button>`
 * thật: Tab tới được, Enter / Space kích hoạt.
 */
export function ToastActionButton({
  toastId,
  action,
}: {
  toastId: ToastId;
  action: ToastActionSpec;
}) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="mt-2"
      onClick={() => {
        router.push(action.href);
        sonnerToast.dismiss(toastId);
      }}
    >
      {action.label}
    </Button>
  );
}
