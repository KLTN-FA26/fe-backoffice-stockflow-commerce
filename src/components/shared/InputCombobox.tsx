"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Command as CommandPrimitive, useCommandState } from "cmdk";
import { cn } from "cn";
import { ChevronDown, X } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";

import type { KeyboardEvent, ReactNode, RefObject } from "react";

const L = UI_LABELS.combobox;
const FIRST_ITEM = '[cmdk-item]:not([aria-disabled="true"])';
const SELECTED_ITEM = '[cmdk-item][data-selected="true"]';

/** Class `CommandItem` trong combobox: dòng đang highlight theo ↑/↓ (`data-selected`) nền muted nhẹ. */
export const COMBOBOX_ITEM_CLASS = "data-selected:bg-bg-muted data-selected:text-ink-primary";

interface InputComboboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chữ hiện trong ô khi đóng — nhãn của giá trị đang chọn ("" = chưa chọn). */
  displayValue: string;
  placeholder: string;
  /** Placeholder khi đang gõ tìm và chưa chọn gì. */
  searchPlaceholder: string;
  ariaLabel: string;
  /** Có thì ô tìm do caller giữ (vd BE lọc theo `q`); không thì giữ nội bộ. */
  search?: string;
  onSearchChange?: (search: string) => void;
  /** `false` khi caller tự lọc (BE lọc) — tắt lọc phía cmdk. */
  shouldFilter?: boolean;
  id?: string;
  hasError?: boolean;
  describedBy?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  /** Cho phép picker mở danh sách khi bấm vào thân ô. */
  openOnClick?: boolean;
  /** Chữ mono khi đã chọn (mã SKU…). */
  mono?: boolean;
  /** Có thì hiện nút ✕ bên phải khi đang giữ một giá trị — bấm xoá giá trị (caller đặt lại state về rỗng). */
  onClear?: () => void;
  onBlur?: () => void;
  /**
   * Ô chữ tự do có gợi ý (vd địa chỉ, kltn-docs 18 BR-13): chữ gõ CHÍNH là giá trị — ô luôn hiện `search`, gõ thêm không
   * tách phần đã chọn, xoá hết chữ không gọi `onClear`, không có nút mũi tên (không có danh sách khi chưa gõ).
   */
  freeText?: boolean;
  contentClassName?: string;
  /** Nội dung dropdown: `CommandList` + item của caller. */
  children: ReactNode;
}

/**
 * Combobox gõ thẳng vào ô (kiểu Combobox của shadcn): ô input là trigger, danh sách xổ ngay dưới;
 * ↑/↓ chọn, Enter xác nhận, Esc đóng. Không chứa nghiệp vụ — option do caller render bằng `CommandItem`.
 *
 * Luật mở (R1, WF4 UX audit): danh sách CHỈ mở khi người dùng gõ ≥ 1 ký tự hoặc bấm nút mũi tên (hoặc Alt+↓).
 * Bấm vào thân ô, Enter, ↑/↓ không mở — bấm chỉ đặt con trỏ. Giá trị đang chọn giữ nguyên trong ô (không bị xoá khi
 * mở); `onClear` thêm nút ✕ để bỏ chọn. Danh sách dài: caller cắt còn `COMBOBOX_MAX_ROWS` dòng + `ComboboxMoreHint`.
 */
export function InputCombobox(props: InputComboboxProps) {
  const [innerSearch, setInnerSearch] = useState("");
  const search = props.search ?? innerSearch;
  const setSearch = props.onSearchChange ?? setInnerSearch;
  const syncInputRef = useRef<HTMLInputElement>(null);
  return (
    <CommandPrimitive shouldFilter={props.shouldFilter} loop className="w-full">
      {/* cmdk chỉ lọc theo search của `Command.Input` — ô ẩn này đồng bộ search, ô thật ở dưới */}
      <CommandPrimitive.Input ref={syncInputRef} value={search} hidden readOnly tabIndex={-1} />
      <ComboboxField {...props} search={search} setSearch={setSearch} syncInputRef={syncInputRef} />
    </CommandPrimitive>
  );
}

function ComboboxField({
  open,
  onOpenChange,
  displayValue,
  placeholder,
  searchPlaceholder,
  ariaLabel,
  search,
  setSearch,
  id,
  hasError,
  describedBy,
  disabled,
  autoFocus,
  openOnClick = false,
  mono,
  onClear,
  onBlur,
  freeText = false,
  contentClassName,
  children,
  syncInputRef,
}: InputComboboxProps & {
  search: string;
  setSearch: (search: string) => void;
  syncInputRef: RefObject<HTMLInputElement | null>;
}) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverId = useId();
  const activeId = useCommandState((state) => state.selectedItemId);

  // `aria-controls` phải trỏ tới thẻ `role="listbox"` của cmdk (CommandList), không phải khung popover: id đó chỉ
  // có trong context của cmdk — lấy từ ô ẩn của cmdk (nó có `aria-controls` đúng) rồi gắn sang ô thật.
  const [listId, setListId] = useState<string | undefined>(undefined);
  useEffect(() => {
    setListId(syncInputRef.current?.getAttribute("aria-controls") ?? undefined);
  }, [syncInputRef]);

  // Mở bằng nút mũi tên (ô tìm còn trống) — xoá hết chữ đã gõ thì danh sách vẫn mở; mở bằng gõ thì đóng lại
  const openedByButton = useRef(false);
  useEffect(() => {
    if (!open) openedByButton.current = false;
  }, [open]);

  const setOpen = (next: boolean) => {
    if (next === open) return;
    onOpenChange(next);
  };

  /** Mở danh sách bằng nút mũi tên / Alt+↓: bắt đầu từ ô tìm trống — thấy đủ danh sách, giá trị đang chọn nằm ở placeholder. */
  const openFromButton = () => {
    if (disabled || open) return;
    openedByButton.current = true;
    setSearch("");
    onOpenChange(true);
  };

  const onType = (typed: string) => {
    if (freeText) {
      setSearch(typed);
      if (typed !== "" && !open) onOpenChange(true);
      else if (typed === "" && open) onOpenChange(false);
      return;
    }
    // Ô đang đóng và giữ một giá trị: chữ trong ô là tên đang chọn + ký tự vừa gõ → chỉ lấy phần gõ thêm làm từ khoá
    const next =
      !open && displayValue && typed.includes(displayValue)
        ? typed.replace(displayValue, "")
        : typed;
    setSearch(next);
    // Chọn hết chữ rồi xoá khi ô đang đóng = bỏ chọn (không để ô bật lại tên cũ)
    if (typed === "" && !open && displayValue && onClear) onClear();
    if (next !== "") {
      if (!open) onOpenChange(true);
    } else if (open && !openedByButton.current) {
      onOpenChange(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (open) {
      // ↑/↓/Enter do cmdk xử lý ở thẻ gốc. Riêng khi gõ thẳng vào ô đang đóng (bàn phím / máy quét), danh sách
      // vừa mở có thể chưa có mục nào được đánh dấu → Enter của cmdk không làm gì; khi đó chọn mục đầu khớp.
      if (e.key === "Enter") {
        const list = document.getElementById(popoverId);
        const first = list?.querySelector<HTMLElement>(FIRST_ITEM);
        if (first && !list?.querySelector(SELECTED_ITEM)) {
          e.preventDefault();
          first.click();
        }
      }
      return;
    }
    // Danh sách đóng: Enter không submit form (người dùng lớn tuổi hay bấm nhầm); ↑/↓ không mở — chỉ Alt+↓ (chuẩn
    // ARIA combobox) cho người dùng bàn phím xem danh sách mà chưa gõ gì
    if (e.key === "Enter") e.preventDefault();
    else if (e.key === "ArrowDown" && e.altKey) {
      e.preventDefault();
      openFromButton();
    }
  };

  const showClear = !!onClear && displayValue !== "" && !open && !disabled;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div
          ref={anchorRef}
          onClick={(event) => {
            if (
              openOnClick &&
              !(event.target instanceof Element && event.target.closest("button"))
            ) {
              inputRef.current?.focus();
              openFromButton();
            }
          }}
          className={cn(
            "bg-bg-surface relative flex h-8 w-full items-center rounded-(--field-radius) border transition-colors",
            "has-disabled:bg-bg-muted has-disabled:cursor-not-allowed",
            hasError
              ? "border-danger focus-within:ring-danger/20 focus-within:ring-3"
              : "border-border-default focus-within:border-brand focus-within:ring-brand/20 focus-within:ring-3",
          )}
        >
          <input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            aria-label={ariaLabel}
            aria-controls={listId}
            aria-expanded={open}
            aria-autocomplete="list"
            aria-activedescendant={open ? activeId : undefined}
            aria-invalid={hasError ? true : undefined}
            aria-describedby={describedBy}
            disabled={disabled}
            autoFocus={autoFocus}
            value={open || freeText ? search : displayValue}
            placeholder={open && !freeText ? displayValue || searchPlaceholder : placeholder}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={() => {
              setOpen(false);
              onBlur?.();
            }}
            className={cn(
              "text-ink-primary placeholder:text-ink-tertiary h-full min-w-0 flex-1 truncate bg-transparent pl-2.5 text-[0.8125rem] outline-none disabled:cursor-not-allowed",
              showClear ? "pr-14" : freeText ? "pr-2.5" : "pr-7",
              mono && !open && displayValue && "font-[family-name:var(--font-mono)]",
            )}
          />
          {showClear && (
            <button
              type="button"
              aria-label={L.clear(ariaLabel)}
              // cmdk bắt Enter ở thẻ gốc (preventDefault) → nút không kích hoạt được bằng bàn phím nếu để nổi bọt
              onKeyDown={(e) => e.stopPropagation()}
              // Giữ focus ở ô input: bấm ✕ xong gõ tiếp được ngay
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onClear?.();
                inputRef.current?.focus();
              }}
              className="text-ink-tertiary hover:text-ink-primary focus-visible:ring-brand/40 absolute right-7 grid size-5 place-items-center rounded-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          )}
          {!freeText && (
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              aria-label={L.open(ariaLabel)}
              aria-expanded={open}
              // Bấm mũi tên: giữ focus ở ô input rồi bật/tắt danh sách
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                inputRef.current?.focus();
                if (open) setOpen(false);
                else openFromButton();
              }}
              className={cn(
                "text-ink-tertiary absolute right-1.5 grid size-5 place-items-center rounded-sm",
                !disabled && "hover:text-ink-primary cursor-pointer",
              )}
            >
              <ChevronDown
                aria-hidden
                className={cn("size-3.5 shrink-0 transition-transform", open && "rotate-180")}
              />
            </button>
          )}
        </div>
      </PopoverAnchor>
      <PopoverContent
        id={popoverId}
        align="start"
        className={cn("w-(--radix-popover-trigger-width) gap-0 p-1", contentClassName)}
        // Focus ở lại ô input để gõ tiếp; bấm vào option không làm ô mất focus
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (e.target instanceof Node && anchorRef.current?.contains(e.target)) e.preventDefault();
        }}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Dòng cuối danh sách khi kết quả nhiều hơn số dòng hiện (R1): "Còn N kết quả — gõ thêm". Caller cắt danh sách còn
 * `COMBOBOX_MAX_ROWS` dòng và truyền số còn lại; `remaining` bỏ trống khi BE chỉ báo còn trang sau (không có tổng).
 * `label` cho caller muốn danh từ riêng ("Còn N khách — gõ thêm…").
 */
export function ComboboxMoreHint({ remaining, label }: { remaining?: number; label?: string }) {
  if (remaining !== undefined && remaining <= 0) return null;
  return (
    <p
      role="status"
      className="text-ink-tertiary border-border-default border-t px-3 py-1.5 text-xs"
    >
      {label ?? (remaining === undefined ? L.moreUnknown : L.more(remaining))}
    </p>
  );
}
