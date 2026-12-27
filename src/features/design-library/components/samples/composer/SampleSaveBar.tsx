"use client";

import { TEXT_TEMPLATE_LABELS as T } from "@/constants";

import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { Button } from "@/components/ui/button";

import type { SampleProblems } from "@/features/design-library/sample/problems";
import type { SampleSaveState } from "./useSampleSave";

interface SampleSaveBarProps {
  problems: SampleProblems;
  save: SampleSaveState;
  /** Được lưu mẫu này (tạo mới hoặc sửa). */
  canSave: boolean;
  /** Được hiện mẫu cho khách (`UPDATE`). */
  canShow: boolean;
}

/** Thanh dưới: còn thiếu gì thì chưa lưu được, và các nút lưu. */
export function SampleSaveBar({ problems, save, canSave, canShow }: SampleSaveBarProps) {
  const [problem] = Object.values(problems);
  const shown = save.current?.status === "ACTIVE";
  const blocked = problem !== undefined || !canSave || save.pending || save.conflict;
  const nothing = save.current !== null && !save.dirty;
  return (
    <FormBottomBar
      note={problem && <span className="text-ink-primary text-sm font-medium">{problem}</span>}
    >
      <Button
        type="button"
        variant={shown ? "default" : "outline"}
        className={shown ? FORM_BAR_ACTION_CLASS.primary : FORM_BAR_ACTION_CLASS.outline}
        disabled={blocked || nothing}
        title={nothing ? T.nothingToSave : undefined}
        onClick={() => save.submit(false)}
      >
        {shown ? T.save : T.saveDraft}
      </Button>
      {!shown && (
        <Button
          type="button"
          className={FORM_BAR_ACTION_CLASS.primary}
          disabled={blocked || !canShow}
          onClick={() => save.submit(true)}
        >
          {T.show}
        </Button>
      )}
    </FormBottomBar>
  );
}
