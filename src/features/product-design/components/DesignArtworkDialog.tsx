"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { ReactNode } from "react";

/** Going through the designs of a round without closing the view. */
export interface DesignSteps {
  index: number;
  count: number;
  onGo: (index: number) => void;
}

/** A design over the whole window. The content is a flex column that takes the height left (`DesignArtwork fill`). */
export function DesignArtworkDialog({
  open,
  title,
  description,
  steps,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  steps?: DesignSteps;
  onClose: () => void;
  children: ReactNode;
}) {
  const opener = useRef<Element | null>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {/* `surface-soft`: the page's token scope; the dialog is portalled out of the page wrapper. */}
      <DialogContent
        className="surface-soft surface-compact flex h-[calc(100dvh-4rem)] flex-col sm:max-w-6xl"
        // Opened by state, not by a DialogTrigger: Radix does not know what to give the focus back to.
        onOpenAutoFocus={() => {
          opener.current = document.activeElement;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current instanceof HTMLElement) opener.current.focus();
        }}
      >
        <DialogHeader className="pr-8">
          <DialogTitle className="break-words">{title}</DialogTitle>
          <DialogDescription>
            {[description, steps && LABELS.counter(steps.index + 1, steps.count)]
              .filter(Boolean)
              .join(" · ") || LABELS.dialogDescription}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
        {steps && steps.count > 1 && (
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={steps.index <= 0}
              onClick={() => steps.onGo(steps.index - 1)}
            >
              <ChevronLeft className="size-4" aria-hidden /> {LABELS.previous}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={steps.index >= steps.count - 1}
              onClick={() => steps.onGo(steps.index + 1)}
            >
              {LABELS.next} <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
