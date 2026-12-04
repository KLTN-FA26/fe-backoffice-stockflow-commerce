"use client";

import { SegmentedControl } from "@/components/shared/SegmentedControl";

/** Một chế độ chọn xe: giá trị gửi BE, nhãn trên nút và câu giải thích (hiện khi chế độ được chọn). */
export interface SelectionModeOption<M extends string> {
  value: M;
  label: string;
  hint: string;
}

interface SelectionModeFieldProps<M extends string> {
  legend: string;
  /** Đặt id cho dòng giải thích (nối `aria-describedby` của nhóm nút). */
  name: string;
  options: readonly SelectionModeOption<M>[];
  value: M;
  onChange: (mode: M) => void;
}

/**
 * "Cách chọn xe" (docs 09 §4.2 "Chế độ chọn xe"): một hàng nút chọn (như `ModePicker` của màn Lập kế hoạch xếp xe),
 * dưới là MỘT dòng giải thích của chế độ đang chọn — không còn năm ô lớn mỗi ô một câu. Danh sách chế độ do màn gọi
 * quyết (ước tính của đơn: 2; ước tính thử: 5).
 */
export function SelectionModeField<M extends string>(props: SelectionModeFieldProps<M>) {
  const hintId = `${props.name}-hint`;
  const hint = props.options.find((option) => option.value === props.value)?.hint;
  return (
    <div className="space-y-1.5">
      <p className="text-[0.8125rem] font-medium">{props.legend}</p>
      <SegmentedControl
        value={props.value}
        onChange={props.onChange}
        options={props.options.map(({ value, label }) => ({ value, label }))}
        label={props.legend}
        aria-describedby={hintId}
      />
      {hint && (
        <p id={hintId} className="text-ink-tertiary text-xs">
          {hint}
        </p>
      )}
    </div>
  );
}
