"use client";

import { useId, useState } from "react";
import { MapPin } from "lucide-react";

import { ADDRESS_SUGGESTION_LABELS as L } from "@/constants";

import { CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

import { COMBOBOX_ITEM_CLASS, InputCombobox } from "./InputCombobox";

/** Một gợi ý địa chỉ như ô cần hiển thị — caller lấy dữ liệu (shared không gọi API). */
export interface AddressSuggestionOption {
  placeId: string;
  description: string;
}

interface AddressAutocompleteProps {
  /** Chữ địa chỉ — chính là giá trị của ô (gõ tay vẫn hợp lệ). */
  value: string;
  /** Mỗi lần gõ: caller cập nhật chữ VÀ bỏ toạ độ đang giữ (18 BR-13: sửa chữ sau khi chọn → xoá toạ độ). */
  onChange: (text: string) => void;
  suggestions: readonly AddressSuggestionOption[];
  /** Người dùng chọn một gợi ý (chuột, hoặc ↑/↓ + Enter). */
  onPick: (suggestion: AddressSuggestionOption) => void;
  /** Ô đang giữ toạ độ của một gợi ý đã chọn — chỉ đổi chữ dòng trạng thái. */
  located: boolean;
  ariaLabel: string;
  placeholder?: string;
  maxLength?: number;
  hasError?: boolean;
  describedBy?: string;
  id?: string;
}

/**
 * Ô địa chỉ có gợi ý (kltn-docs 18 BR-13): là ô chữ tự do — gõ tay luôn được, gợi ý chỉ là trợ giúp; không có gợi ý (BE
 * tắt tính năng, Goong lỗi) thì ô như ô nhập thường, không báo lỗi. Dưới ô là dòng trạng thái trung tính
 * "Đã / Chưa xác định vị trí trên bản đồ". Dựng trên `InputCombobox` (chế độ `freeText`), không chứa nghiệp vụ hay API.
 */
export function AddressAutocomplete({
  value,
  onChange,
  suggestions,
  onPick,
  located,
  ariaLabel,
  placeholder,
  maxLength,
  hasError,
  describedBy,
  id,
}: AddressAutocompleteProps) {
  const [open, setOpen] = useState(false);
  // useId, not the label: an id built from "Địa chỉ lấy hàng" would hold spaces, which aria-describedby splits on.
  const statusId = `${useId()}-location-status`;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <InputCombobox
        freeText
        open={open && suggestions.length > 0}
        onOpenChange={setOpen}
        search={value}
        onSearchChange={(text) => onChange(maxLength ? text.slice(0, maxLength) : text)}
        shouldFilter={false}
        displayValue={value}
        placeholder={placeholder ?? ""}
        searchPlaceholder={placeholder ?? ""}
        ariaLabel={ariaLabel}
        id={id}
        hasError={hasError}
        describedBy={[describedBy, statusId].filter(Boolean).join(" ")}
      >
        <CommandList aria-label={L.listLabel} className="max-h-72">
          <CommandGroup>
            {suggestions.map((suggestion) => (
              <CommandItem
                key={suggestion.placeId}
                value={suggestion.placeId}
                onSelect={() => {
                  setOpen(false);
                  onPick(suggestion);
                }}
                className={COMBOBOX_ITEM_CLASS}
              >
                <span className="min-w-0 truncate">{suggestion.description}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </InputCombobox>
      <AddressLocationStatus id={statusId} located={located} />
    </div>
  );
}

/**
 * Dòng trạng thái vị trí của một địa chỉ (18 BR-13) — trung tính, không phải lỗi: thiếu toạ độ không chặn lưu. Dùng cả ở
 * nơi chỉ hiển thị địa chỉ đã chọn (vd đổi địa chỉ giao của đơn).
 */
export function AddressLocationStatus({ located, id }: { located: boolean; id?: string }) {
  return (
    <p
      id={id}
      aria-live="polite"
      className="text-ink-tertiary flex items-center gap-1 text-xs leading-4"
    >
      <MapPin aria-hidden className={located ? "text-accent size-3" : "size-3"} />
      {located ? L.located : L.notLocated}
    </p>
  );
}
