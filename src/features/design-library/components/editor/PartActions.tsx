"use client";

import { ArrowDown, ArrowUp, Copy, SplitSquareHorizontal, Trash2 } from "lucide-react";

import { JOINED_FONT_CODES, TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { graphemes } from "@/features/design-library/text/graphemes";
import { restackPart } from "@/features/design-library/text/text-ops";

import { FIELD_HINT_CLASS } from "@/components/shared/FormField";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import type { DocPart } from "@/features/design-library/text/text-doc";
import type { TextEditorState } from "./useTextEditor";

const BUTTON = "border-border-default bg-bg-surface text-ink-secondary rounded-(--action-radius)";

/** Việc trên phần đang chọn: tách từng chữ cái, nhân bản, đổi lớp, xoá. */
export function PartActions({
  part,
  editor,
  ready,
}: {
  part: DocPart;
  editor: TextEditorState;
  ready: boolean;
}) {
  const { doc } = editor;
  const at = doc.parts.indexOf(part);
  const letters = graphemes(part.content).filter((letter) => letter.trim() !== "");
  const icons = [
    { label: T.duplicate, icon: Copy, run: () => editor.duplicate(part.id), off: false },
    {
      label: T.raise,
      icon: ArrowUp,
      run: () => editor.change(restackPart(doc, part.id, 1)),
      off: at === doc.parts.length - 1,
    },
    {
      label: T.lower,
      icon: ArrowDown,
      run: () => editor.change(restackPart(doc, part.id, -1)),
      off: at === 0,
    },
    { label: T.remove, icon: Trash2, run: () => editor.remove(part.id), off: false },
  ];
  return (
    <div className="border-border-default space-y-2 border-t pt-3">
      <Button
        type="button"
        variant="outline"
        className={`${BUTTON} w-full`}
        disabled={!ready || letters.length < 2}
        onClick={() => {
          if (!editor.split(part.id)) toast.error(T.splitTooMany);
        }}
      >
        <SplitSquareHorizontal className="size-4" aria-hidden />
        {T.split}
      </Button>
      <p className={FIELD_HINT_CLASS}>
        {JOINED_FONT_CODES.includes(part.fontCode) ? T.splitJoined : T.splitHint}
      </p>
      <div className="flex gap-1.5">
        {icons.map(({ label, icon: Icon, run, off }) => (
          <Button
            key={label}
            type="button"
            variant="outline"
            aria-label={label}
            title={label}
            disabled={off}
            onClick={run}
            className={`${BUTTON} flex-1 ${label === T.remove ? "text-danger" : ""}`}
          >
            <Icon className="size-4" aria-hidden />
          </Button>
        ))}
      </div>
    </div>
  );
}
