"use client";

import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";

import { ANSWER_VERDICTS, ASSISTANT_LIMITS, ASSISTANT_STORAGE_KEYS } from "@/constants/assistant";

import { usePagedList } from "@/hooks/use-paged-list";

import { useMarkedAnswers } from "../../queries";

const NO_SORT = new Set<string>();
const DEFAULT_VERDICT = "DOWN";

/**
 * Trạng thái "Câu trả lời bị chấm": mọi bộ lọc trên URL (nuqs) với đúng tên tham số BE `GET /assistant/feedback`
 * (`verdict`, `from`, `to`; contract §5.1) — đều gửi BE, không lọc ở FE. Trang trên URL từ 1, gửi BE từ 0; số dòng mỗi
 * trang (localStorage) không vượt 50 của BE.
 */
export function useMarkedAnswersState(enabled: boolean) {
  const paged = usePagedList(ASSISTANT_STORAGE_KEYS.markedAnswersConfig, NO_SORT);
  const [verdict, setVerdict] = useQueryState(
    "verdict",
    parseAsStringLiteral(ANSWER_VERDICTS).withDefault(DEFAULT_VERDICT),
  );
  const [from, setFrom] = useQueryState("from", parseAsString.withDefault(""));
  const [to, setTo] = useQueryState("to", parseAsString.withDefault(""));
  const pageSize = Math.min(paged.pageSize, ASSISTANT_LIMITS.markedAnswersPageSize);

  const query = useMarkedAnswers(
    {
      verdict,
      from: from || undefined,
      to: to || undefined,
      page: paged.apiPage,
      size: pageSize,
    },
    enabled,
  );

  const hasDates = !!from || !!to;
  const verdictFiltered = verdict !== DEFAULT_VERDICT;
  const clearDates = () => {
    void setFrom("");
    void setTo("");
    paged.resetPage();
  };
  const clearVerdict = () => {
    void setVerdict(null);
    paged.resetPage();
  };

  return {
    ...paged,
    pageSize,
    query,
    verdict,
    from,
    to,
    hasDates,
    verdictFiltered,
    hasFilters: hasDates || verdictFiltered,
    /** BE nhận MỘT đánh giá; bấm lại đánh giá đang chọn → về mặc định DOWN. */
    toggleVerdict: (next: (typeof ANSWER_VERDICTS)[number]) => {
      void setVerdict(next === verdict ? null : next);
      paged.resetPage();
    },
    setDates: (range: { from: string; to: string }) => {
      void setFrom(range.from);
      void setTo(range.to);
      paged.resetPage();
    },
    clearDates,
    clearVerdict,
    clearFilters: () => {
      clearDates();
      void setVerdict(null);
    },
  };
}

export type MarkedAnswersState = ReturnType<typeof useMarkedAnswersState>;
