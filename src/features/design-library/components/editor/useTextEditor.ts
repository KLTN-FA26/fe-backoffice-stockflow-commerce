"use client";

import { useEffect, useState } from "react";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { historyOf, record, redo, undo } from "@/features/design-library/text/history";
import { newPartId } from "@/features/design-library/text/text-doc";
import {
  addPart,
  duplicatePart,
  removePart,
  splitPart,
} from "@/features/design-library/text/text-ops";

import { useTextKit } from "../text-fonts";

import type { DocPart, TextDoc } from "@/features/design-library/text/text-doc";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/** Bản đang soạn, phần đang chọn và các bước hoàn tác. */
export function useTextEditor(initial: TextDoc) {
  const kit = useTextKit();
  const [history, setHistory] = useState(() => historyOf(initial));
  const [selectedId, setSelectedId] = useState<string | null>(initial.parts[0]?.id ?? null);
  const doc = history.present;
  const selected: DocPart | null = doc.parts.find((part) => part.id === selectedId) ?? null;

  const change = (next: TextDoc, tag?: string) =>
    setHistory((before) => record(before, next, tag ?? null));

  // Ctrl+Z trong ô nhập là hoàn tác chữ của trình duyệt, không phải của mẫu
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || isTyping(event.target)) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      setHistory(key === "y" || event.shiftKey ? redo : undo);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return {
    kit,
    doc,
    selected,
    select: setSelectedId,
    change,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => setHistory(undo),
    redo: () => setHistory(redo),
    reset: (next: TextDoc) => {
      setHistory(historyOf(next));
      setSelectedId(next.parts[0]?.id ?? null);
    },
    add: () => {
      const id = newPartId();
      change(addPart(doc, id, T.newContent, kit));
      setSelectedId(id);
    },
    duplicate: (id: string) => {
      const copyId = newPartId();
      change(duplicatePart(doc, id, copyId));
      setSelectedId(copyId);
    },
    remove: (id: string) => {
      const at = doc.parts.findIndex((part) => part.id === id);
      const next = removePart(doc, id);
      change(next);
      setSelectedId((next.parts[at] ?? next.parts.at(-1))?.id ?? null);
    },
    /** `false` khi tách ra thì mẫu quá số phần cho phép. */
    split: (id: string): boolean => {
      const result = splitPart(doc, id, kit, newPartId);
      if (!result) return false;
      change(result.doc);
      setSelectedId(result.ids[0] ?? null);
      return true;
    },
  };
}

export type TextEditorState = ReturnType<typeof useTextEditor>;
