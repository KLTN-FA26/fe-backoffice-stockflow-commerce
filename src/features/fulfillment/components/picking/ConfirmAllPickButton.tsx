"use client";

import { CheckCheck } from "lucide-react";
import { useState } from "react";

import { PICK_LINE_LABELS } from "@/constants";
import { isConfirmableLine } from "@/features/fulfillment/pick-line-lifecycle";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { TOOLBAR_ACTION_CLASS } from "@/components/shared/ListToolbar";
import { Button } from "@/components/ui/button";

import type { PickLine } from "@/features/fulfillment/types";
import type { useConfirmPickRows } from "./useConfirmPickRows";

const C = PICK_LINE_LABELS.confirmRow;

/** Nút cuối bảng: xác nhận lấy lần lượt mọi dòng còn chờ (có hỏi lại trước khi chạy). */
export function ConfirmAllPickButton({
  lines,
  rows,
}: {
  lines: readonly PickLine[];
  rows: ReturnType<typeof useConfirmPickRows>;
}) {
  const [open, setOpen] = useState(false);
  const count = lines.filter((line) => isConfirmableLine(line) && !!line.lpn).length;
  if (count === 0) return null;
  const running = rows.progress !== null;
  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="outline"
        className={TOOLBAR_ACTION_CLASS}
        disabled={running}
        onClick={() => setOpen(true)}
      >
        <CheckCheck className="size-4" aria-hidden />
        {rows.progress ? C.running(rows.progress.done, rows.progress.total) : C.all(count)}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={C.allTitle}
        description={C.allDescription(count)}
        confirmLabel={C.all(count)}
        onConfirm={() => void rows.confirmAll(lines)}
      />
    </div>
  );
}
