"use client";

import { useEffect, useRef } from "react";

import type { EditorModel } from "./use-editor";

/** Nơi phím mũi tên / Ctrl+Z có nghĩa riêng (gõ chữ, danh sách vị trí, nhóm chọn bước, hộp thoại): không cướp phím. */
const OWN_KEYS =
  'input, textarea, select, [contenteditable="true"], [role="listbox"], [role="radiogroup"], [role="menu"], [role="dialog"], [role="alertdialog"]';

/**
 * Phím tắt của trình soạn: mũi tên = nhích kiện đang chọn (↑ ra phía cửa, ↓ vào đầu xe, ←→ ngang xe), PgUp / PgDn = nâng /
 * hạ, Ctrl/⌘+Z hoàn tác, Ctrl/⌘+Shift+Z hoặc Ctrl+Y làm lại. Bước nhích theo ô "Bước" của bàn nhích. (Esc bỏ chọn nằm ở
 * `useEditor`.)
 */
export function useEditorKeys(editor: EditorModel): void {
  const latest = useRef(editor);
  useEffect(() => {
    latest.current = editor;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(OWN_KEYS)) return;
      const model = latest.current;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && !event.altKey && (key === "z" || key === "y")) {
        event.preventDefault();
        if (key === "y" || event.shiftKey) model.redo();
        else model.undo();
        return;
      }
      if (mod || event.altKey || event.shiftKey || model.selected.length === 0) return;
      const move = {
        ArrowUp: ["z", 1],
        ArrowDown: ["z", -1],
        ArrowLeft: ["x", -1],
        ArrowRight: ["x", 1],
        PageUp: ["y", 1],
        PageDown: ["y", -1],
      } as const;
      const hit = move[event.key as keyof typeof move];
      if (!hit) return;
      event.preventDefault();
      model.nudge(hit[0], hit[1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
