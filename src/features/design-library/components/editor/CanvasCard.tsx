"use client";

import { Plus, Redo2, Undo2 } from "lucide-react";

import { TEXT_TEMPLATE_LABELS as T, TEXT_TEMPLATE_LIMITS as LIMITS } from "@/constants";

import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { TextCanvas } from "./TextCanvas";

import type { TextEditorState } from "./useTextEditor";

const BUTTON =
  "border-border-default bg-bg-surface text-ink-secondary h-(--action-h) rounded-(--action-radius)";

/** Khung soạn cùng thanh nút: thêm phần chữ, hoàn tác, làm lại. */
export function CanvasCard({ editor, ready }: { editor: TextEditorState; ready: boolean }) {
  const { parts } = editor.doc;
  const steps = [
    { label: T.undo, icon: Undo2, run: editor.undo, on: editor.canUndo },
    { label: T.redo, icon: Redo2, run: editor.redo, on: editor.canRedo },
  ];
  return (
    <section className="border-border-default bg-bg-surface overflow-hidden rounded-(--card-radius) border shadow-(--card-shadow)">
      <div className="border-border-default flex items-center gap-2 border-b px-3 py-2">
        <Button
          type="button"
          variant="outline"
          className={BUTTON}
          disabled={parts.length >= LIMITS.maxParts}
          onClick={editor.add}
        >
          <Plus className="size-4" aria-hidden />
          {T.addPart}
        </Button>
        {!ready && (
          <span role="status" className="text-ink-secondary text-xs">
            {T.loadingFonts}
          </span>
        )}
        <div className="ml-auto flex gap-1.5">
          {steps.map(({ label, icon: Icon, run, on }) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              aria-label={label}
              title={label}
              className={BUTTON}
              disabled={!on}
              onClick={run}
            >
              <Icon className="size-4" aria-hidden />
            </Button>
          ))}
        </div>
      </div>
      <div className="bg-drawing-paper relative h-[clamp(20rem,58vh,44rem)]">
        {/* Phông của mẫu chưa về thì chữ vẽ sai dáng: chờ xong mới hiện lần đầu */}
        {ready || editor.canUndo ? (
          <TextCanvas editor={editor} />
        ) : (
          <Skeleton className="size-full" />
        )}
        {parts.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="bg-bg-surface text-ink-secondary rounded-(--r-md) px-3 py-2 text-sm">
              {T.canvasEmpty}
            </p>
          </div>
        )}
      </div>
      <p className="border-border-default text-ink-secondary border-t px-3 py-2 text-xs">
        {T.canvasHint}
      </p>
    </section>
  );
}
