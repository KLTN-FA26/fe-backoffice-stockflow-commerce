"use client";

import dynamic from "next/dynamic";

import { ASSISTANT_CHAT_LABELS } from "@/constants/labels-assistant-chat";

import { Notice } from "@/components/shared/Notice";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { AnswerTables } from "./AnswerTables";

import type { TranscriptEntry } from "../../types";

const L = ASSISTANT_CHAT_LABELS.answer;

/** `react-markdown` nạp riêng (kế hoạch v2 §1b): không vào bundle đầu của trang admin. */
const AnswerMarkdown = dynamic(() => import("./AnswerMarkdown").then((m) => m.AnswerMarkdown), {
  loading: () => <Skeleton className="h-10 w-full" />,
});

type AnswerFields = Pick<
  TranscriptEntry,
  | "text"
  | "cutShort"
  | "citations"
  | "tables"
  | "suggestions"
  | "unverifiedNumbers"
  | "unverifiedCodes"
  | "instructionLike"
>;

/**
 * Một câu trả lời: markdown an toàn (mã đơn / thùng thành link, mã-số chưa kiểm tô nền), bảng dữ liệu dạng chữ, nguồn
 * quy tắc, câu hỏi tiếp, dòng báo bị cắt, cảnh báo ghi chú giống lời ra lệnh.
 */
export function AnswerBody({
  answer,
  onAsk,
}: {
  answer: AnswerFields;
  /** Bấm câu hỏi gợi ý → hỏi tiếp. Không truyền (thiếu quyền hỏi / đang gửi) → không hiện nút. */
  onAsk?: (question: string) => void;
}) {
  const unverified = [...answer.unverifiedNumbers, ...answer.unverifiedCodes];
  return (
    <div className="space-y-2">
      <AnswerMarkdown text={answer.text} unverified={unverified} />
      {unverified.length > 0 && <p className="text-ink-secondary text-[0.75rem]">{L.unverified}</p>}
      {answer.cutShort && <Notice tone="warning">{L.cutShort}</Notice>}
      {answer.instructionLike.length > 0 && <Notice tone="warning">{L.instructionLike}</Notice>}
      <AnswerTables tables={answer.tables} />
      {answer.citations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 text-[0.75rem]">
          <span className="text-ink-secondary">{L.citations}:</span>
          <ul aria-label={L.citations} className="flex flex-wrap gap-1">
            {answer.citations.map((citation) => (
              <li
                key={citation}
                className="border-border-default bg-bg-subtle text-ink-primary rounded-(--r-sm) border px-1.5 py-px font-[family-name:var(--font-mono)]"
              >
                {citation}
              </li>
            ))}
          </ul>
        </div>
      )}
      {onAsk && answer.suggestions.length > 0 && (
        <div className="space-y-1">
          <p className="text-ink-secondary text-[0.75rem]">{L.suggestions}</p>
          <div className="flex flex-col items-start gap-1">
            {answer.suggestions.map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onAsk(suggestion)}
                className="h-auto max-w-full rounded-(--r-md) py-1 text-left text-[0.75rem] whitespace-normal"
              >
                {suggestion}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
