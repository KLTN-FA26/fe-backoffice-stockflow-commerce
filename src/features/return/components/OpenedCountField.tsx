"use client";

import { RETURN_RECEIPT_LABELS } from "@/constants/labels-return";
import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { NumberInput } from "@/components/shared/NumberInput";
import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Checkbox } from "@/components/ui/checkbox";

const D = RETURN_RECEIPT_LABELS.detail;

/** WF-05 TH-4: "Thùng đã mở" mở ô "Số đếm thực tế" (bắt buộc khi bật, không điền sẵn). */
export function OpenedCountField({
  opened,
  counted,
  onOpenedChange,
  onCountedChange,
}: {
  opened: boolean;
  counted: string;
  onOpenedChange: (opened: boolean) => void;
  onCountedChange: (counted: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <label className="text-ink-secondary flex min-h-11 items-center gap-2 text-[0.8125rem]">
        <Checkbox checked={opened} onCheckedChange={(next) => onOpenedChange(next === true)} />
        {D.opened}
      </label>
      {opened && (
        <div className="flex items-center gap-2">
          <label htmlFor="rr-counted" className={FIELD_LABEL_CLASS}>
            {D.counted}
          </label>
          <NumberInput
            id="rr-counted"
            grouped
            required
            className={`${FORM_INPUT_CLASS} w-24 tabular-nums`}
            value={counted}
            onChange={(event) => onCountedChange(event.target.value)}
          />
        </div>
      )}
    </div>
  );
}
