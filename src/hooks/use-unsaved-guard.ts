"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Liên kết trong trang mà một cú bấm sẽ đưa người dùng đi nơi khác (không mở tab mới, không tải file). */
function leavingAnchor(event: MouseEvent): HTMLAnchorElement | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const target = event.target instanceof Element ? event.target : null;
  const anchor = target?.closest("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return null;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  // Cùng đường dẫn (chỉ khác #hash) không rời trang
  if (url.pathname === window.location.pathname && url.search === window.location.search)
    return null;
  return anchor;
}

export interface UnsavedGuard {
  /** Người dùng vừa định rời trang (bấm liên kết, nút Back) khi còn thay đổi chưa lưu — cần hỏi. */
  blocked: boolean;
  /** Ở lại và tiếp tục chỉnh sửa. */
  stay: () => void;
  /** Bỏ thay đổi và đi tiếp tới nơi người dùng đã định. */
  leave: () => void;
}

type Pending = { kind: "link"; anchor: HTMLAnchorElement } | { kind: "back" };

/**
 * Còn thay đổi chưa lưu thì không để mất âm thầm:
 * - đóng / tải lại tab: trình duyệt tự hỏi (`beforeunload`);
 * - bấm liên kết trong trang (menu bên, breadcrumb…): chặn lại, `blocked` bật để nơi dùng mở hộp thoại; "Bỏ thay đổi" thì
 *   bấm lại đúng liên kết đó;
 * - nút Back của trình duyệt: lúc có thay đổi ta chèn một mục lịch sử giữ chỗ cùng địa chỉ, nên Back chỉ lấy mất mục đó
 *   (vẫn ở trang này) và ta hỏi; ở lại thì chèn lại mục giữ chỗ, bỏ thay đổi thì lùi tiếp thật sự. Hết thay đổi (đã lưu /
 *   thoát) mà mục giữ chỗ còn đó thì lùi bỏ nó để lần Back sau không "đứng im".
 */
export function useUnsavedGuard(dirty: boolean): UnsavedGuard {
  const [blocked, setBlocked] = useState(false);
  const pending = useRef<Pending | null>(null);
  /** Đã cho phép rời (sau "Bỏ thay đổi"): liên kết bấm lại / lùi lịch sử không bị chặn nữa. */
  const allow = useRef(false);
  /** Mục lịch sử giữ chỗ đang nằm trên cùng (ta đang đứng trên nó). */
  const placeholder = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    const onClick = (event: MouseEvent) => {
      if (allow.current) return;
      const anchor = leavingAnchor(event);
      if (!anchor) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      pending.current = { kind: "link", anchor };
      setBlocked(true);
    };
    // Pha bắt: chạy trước bộ xử lý của Next Link nên chặn được cú điều hướng của nó
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty]);

  useEffect(() => {
    if (!dirty) return;
    const href = window.location.href;
    window.history.pushState(window.history.state, "", href);
    placeholder.current = true;
    const onPop = () => {
      if (allow.current) return;
      // Back vừa lấy mất mục giữ chỗ
      placeholder.current = false;
      pending.current = { kind: "back" };
      setBlocked(true);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Hết thay đổi mà chưa rời trang: bỏ mục giữ chỗ nếu ta đang đứng đúng trên nó
      if (placeholder.current && !allow.current && window.location.href === href)
        window.history.back();
      placeholder.current = false;
    };
  }, [dirty]);

  const stay = useCallback(() => {
    const was = pending.current;
    pending.current = null;
    setBlocked(false);
    if (was?.kind === "back" && !placeholder.current) {
      window.history.pushState(window.history.state, "", window.location.href);
      placeholder.current = true;
    }
  }, []);

  const leave = useCallback(() => {
    const was = pending.current;
    pending.current = null;
    setBlocked(false);
    if (!was) return;
    allow.current = true;
    if (was.kind === "link") {
      was.anchor.click();
      // Điều hướng của Next hoàn tất bất đồng bộ: giữ "cho phép" một lúc (để cleanup không lùi lịch sử nhầm); nếu rốt cuộc
      // không rời được thì bảo vệ lại
      window.setTimeout(() => {
        allow.current = false;
      }, 1500);
    } else {
      window.history.back();
    }
  }, []);

  return { blocked, stay, leave };
}
