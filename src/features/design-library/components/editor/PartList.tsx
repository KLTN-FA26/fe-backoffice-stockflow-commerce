"use client";

import { cn } from "cn";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import type { TextEditorState } from "./useTextEditor";

/** Các phần của mẫu, phần nằm trên cùng đứng đầu: chọn được cả phần bị phần khác che. */
export function PartList({ editor }: { editor: TextEditorState }) {
  const { doc, selected, kit } = editor;
  if (doc.parts.length === 0) return null;
  return (
    <ul aria-label={T.parts} className="max-h-44 space-y-0.5 overflow-x-hidden overflow-y-auto">
      {[...doc.parts].reverse().map((part) => (
        <li key={part.id}>
          <button
            type="button"
            aria-pressed={part.id === selected?.id}
            onClick={() => editor.select(part.id)}
            className={cn(
              "hover:bg-bg-muted focus-visible:ring-brand/30 flex w-full items-center gap-2 rounded-(--r-sm) px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2",
              part.id === selected?.id && "bg-bg-muted font-medium",
            )}
          >
            <span
              aria-hidden
              className="border-border-strong size-3 shrink-0 rounded-full border"
              style={{ backgroundColor: part.color }}
            />
            <span className="text-ink-primary min-w-0 flex-1 truncate">
              {part.content.replace(/\n/g, " ") || "…"}
            </span>
            <span className="text-ink-secondary shrink-0 text-xs">
              {kit.fonts[part.fontCode]?.label ?? part.fontCode}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
