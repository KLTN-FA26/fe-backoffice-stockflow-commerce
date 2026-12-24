"use client";

import { Copy } from "lucide-react";

import { CLIPBOARD_LABELS } from "@/constants";
import { COSTING_LABELS } from "@/constants/labels-cost-pricing";
import { ActionTrigger } from "@/components/shared/ObjectActions";
import { toast } from "@/components/shared/Toast";

const F = COSTING_LABELS.facts;

/**
 * "Sao chép thông số": the BE's plain-text block (`CostingFacts.copyText`: delivery, batches, the warehouses and each
 * line's able to print it, with their addresses) onto the clipboard, for the freight / costing software outside the system. An
 * action of the page header. `navigator.clipboard` is absent outside a secure context: say so.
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
  return <ActionTrigger icon={Copy} label={F.copy} onClick={() => void copy()} />;
}
