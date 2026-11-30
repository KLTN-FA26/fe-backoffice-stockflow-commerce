"use client";

import { LayoutPanelLeft } from "lucide-react";

import { WORK_PROFILE_LABELS } from "@/constants/labels-nav";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";

import type { WorkProfileChoice, WorkProfileKey } from "./work-profiles";

interface WorkProfileSwitcherProps {
  value: WorkProfileChoice;
  /** Hồ sơ người dùng khớp (≥ 2) — liệt kê theo thứ tự cố định, cuối cùng là "Tất cả chức năng". */
  matching: readonly WorkProfileKey[];
  onChange: (choice: WorkProfileChoice) => void;
}

/**
 * Ô chọn bố cục menu ở đáy sidebar (§E1, QUYET-DINH B7) cho người khớp nhiều hồ sơ công việc. Chỉ đổi cách xếp menu và
 * trang "Việc của bạn" — không cấp hay bớt quyền; lựa chọn lưu trên trình duyệt theo người dùng.
 */
export function WorkProfileSwitcher({ value, matching, onChange }: WorkProfileSwitcherProps) {
  const choices: readonly WorkProfileChoice[] = [...matching, "all"];
  return (
    <div className="flex min-w-0 items-center gap-2 px-1">
      <LayoutPanelLeft className="text-ink-tertiary size-3.5 shrink-0" aria-hidden="true" />
      <Select
        value={value}
        onValueChange={(next) => {
          const choice = choices.find((option) => option === next);
          if (choice) onChange(choice);
        }}
      >
        <SelectTrigger
          size="sm"
          aria-label={WORK_PROFILE_LABELS.switcher}
          className="min-w-0 flex-1"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent title={WORK_PROFILE_LABELS.switcher}>
          {choices.map((choice) => (
            <SelectItem key={choice} value={choice}>
              {WORK_PROFILE_LABELS[choice]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
