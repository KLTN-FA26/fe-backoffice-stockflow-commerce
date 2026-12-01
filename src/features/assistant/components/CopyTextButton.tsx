"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

import { CLIPBOARD_LABELS } from "@/constants";
import { ASSISTANT_LABELS } from "@/constants/labels-assistant";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

const L = ASSISTANT_LABELS.draft;
const COPIED_MS = 1500;

/**
 * Nút "Sao chép" có chữ cho cả đoạn văn (bản nháp). `CopyButton` dùng chung là nút icon cho một MÃ và đặt cả giá trị vào
 * `aria-label` — không hợp cho đoạn chữ dài; cách sao chép và báo lỗi giữ như `CopyButton`.
 */
export function CopyTextButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      toast.error(CLIPBOARD_LABELS.failed);
    }
  };

  const Icon = copied ? Check : Copy;
  return (
    <Button
      type="button"
      size="sm"
      onClick={() => void copy()}
      disabled={text.trim().length === 0}
      className="rounded-(--action-radius)"
    >
      <Icon className="size-3.5" aria-hidden />
      {copied ? L.copied : L.copy}
    </Button>
  );
}
