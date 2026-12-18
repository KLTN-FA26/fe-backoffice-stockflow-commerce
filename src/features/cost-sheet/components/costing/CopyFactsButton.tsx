"use client";

import { Copy } from "lucide-react";

import { CLIPBOARD_LABELS } from "@/constants";
import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

const F = COSTING_LABELS.facts;

/**
 * "Sao chép thông số": the BE's plain-text block (`CostingFacts.copyText`) onto the clipboard, for pasting into the
 * freight / costing software outside the system. `navigator.clipboard` is absent outside a secure context: say so.
 */
export function CopyFactsButton({ text }: { text: string }) {
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(text);
      toast.success(F.copied);
    } catch {
      toast.error(CLIPBOARD_LABELS.failed);
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
      <Copy className="size-3.5" aria-hidden />
      {F.copy}
    </Button>
  );
}
