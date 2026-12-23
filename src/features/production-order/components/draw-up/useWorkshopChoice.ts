import { useState } from "react";

import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";

import { useWorkshopOptions } from "@/features/production-order/queries";
import { EMPTY_DRAFT, workshopChoice } from "@/features/production-order/workshop-choice";

import type { WorkshopChoiceState } from "@/features/production-order/workshop-choice";
import type { WorkshopOptionsOf } from "@/features/production-order/workshop-choice-schemas";

const waiting = (blocked: string): WorkshopChoiceState => ({
  option: null,
  choosing: false,
  blocked,
  body: null,
  picked: [],
});

/** Xưởng của kho, phần đang chọn và kết quả (`state`). `of` null = chưa lập được nên không đọc. */
export function useWorkshopChoice(of: WorkshopOptionsOf | null) {
  const query = useWorkshopOptions(of);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const state = query.data
    ? workshopChoice(query.data, draft)
    : waiting(query.isError ? L.loadFailed : L.loading);
  return { query, draft, setDraft, reset: () => setDraft(EMPTY_DRAFT), state };
}

export type WorkshopChoiceForm = ReturnType<typeof useWorkshopChoice>;
