"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "cn";
import { format, isValid, parseISO } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { vi } from "react-day-picker/locale";

import { DATE_PICKER_YEAR_SPAN, UI_LABELS } from "@/constants";
import {
  addDaysIso,
  formatDate,
  isoToDateText,
  maskDateInput,
  parseDateInput,
  todayIso,
} from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { FORM_INPUT_CLASS } from "./form-control-classes";
import { useTypedField } from "./use-typed-field";

import type { Ref } from "react";

const L = UI_LABELS.datePicker;
const ISO_DATE = "yyyy-MM-dd";
/** Một ngày đã gõ đủ: dd/MM/yyyy. */
const FULL_DATE_LENGTH = 10;

/** Nút chọn nhanh trong lịch — `value` là `YYYY-MM-DD`. */
export interface QuickDate {
  label: string;
  value: string;
}

interface DatePickerProps {
  /** Ngày `YYYY-MM-DD` ("" = chưa chọn) — cùng định dạng `<input type="date">` mà form/URL đang giữ. */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  /** Ngày nhỏ nhất / lớn nhất chọn được (`YYYY-MM-DD`); ngày ngoài khoảng bị mờ, không bấm được, gõ vào cũng không nhận. */
  min?: string;
  max?: string;
  placeholder?: string;
  /** Cho xoá về "" (ô lọc). Ô bắt buộc thì để `false` — bấm lại ngày đang chọn không bỏ chọn. */
  clearable?: boolean;
  /**
   * Ô FORM không bắt buộc: xoá được như ô lọc (nút "Xoá ngày", bấm lại ngày đang chọn), nhưng chữ gõ chưa nhận được xử lý
   * như ô bắt buộc — báo "" cho form, giữ chữ và lý do. Form chặn lưu bằng `onRejectedChange`, vì "" ở ô này là hợp lệ.
   */
  optional?: boolean;
  /**
   * Báo khi ô đang giữ chữ gõ chưa nhận được (dở, ngày không có thật, ngoài `min`–`max`) và khi hết: `true` lúc bắt đầu,
   * `false` lúc chữ được nhận / xoá / ô rời khỏi màn. Form dùng để không lưu khi người dùng thấy một ngày mà form chỉ có "".
   */
  onRejectedChange?: (rejected: boolean) => void;
  /**
   * Nút chọn nhanh trong lịch (vd "Hết hạn báo giá"). Bỏ trống → chọn bộ theo ngữ cảnh `quickKind`; nút nào nằm ngoài
   * `min`–`max` thì không hiện.
   */
  quickDates?: QuickDate[];
  /**
   * Ngữ cảnh của ô: `past` = ngày đã xảy ra (lọc theo ngày đặt / ngày thu, ngày hoá đơn…) → Hôm nay / Hôm qua /
   * 7 ngày trước, không đề nghị ngày tương lai; `future` = hạn / lịch hẹn → Hôm nay / Ngày mai / +7 ngày. Bỏ trống: suy ra
   * từ `max` ≤ hôm nay (past), còn lại coi là hạn (future).
   */
  quickKind?: "past" | "future";
  disabled?: boolean;
  autoFocus?: boolean;
  onBlur?: () => void;
  ref?: Ref<HTMLInputElement>;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/** `YYYY-MM-DD` → Date theo giờ máy (không lệch ngày như `new Date(iso)` ở UTC); sai định dạng → undefined. */
function toDate(iso: string | undefined): Date | undefined {
  if (!iso) return undefined;
  const date = parseISO(iso);
  return isValid(date) ? date : undefined;
}

function defaultQuickDates(today: string, kind: "past" | "future"): QuickDate[] {
  return kind === "past"
    ? [
        { label: L.today, value: today },
        { label: L.yesterday, value: addDaysIso(today, -1) },
        { label: L.lastWeek, value: addDaysIso(today, -7) },
      ]
    : [
        { label: L.today, value: today },
        { label: L.tomorrow, value: addDaysIso(today, 1) },
        { label: L.nextWeek, value: addDaysIso(today, 7) },
      ];
}

/**
 * Ô ngày dd/MM/yyyy: GÕ được (gõ liền 8 chữ số, dấu "/" tự thêm) + nút lịch (shadcn Calendar trong Popover: dropdown
 * tháng / năm, ←/→/↑/↓ di chuyển, Enter chọn, Esc đóng) + nút ngày nhanh. Tab đi tiếp sang ô sau, KHÔNG bật lịch —
 * chỉ nút lịch mới mở. Thay cho `<input type="date">` gốc (kiểu Mỹ tháng/ngày). Giá trị vẫn là `YYYY-MM-DD`.
 * Không chứa nghiệp vụ — ràng buộc ngày do caller truyền qua `min` / `max`.
 *
 * Chữ gõ không nhận được (dở, ngày không có thật, ngoài `min`–`max`, ngoài khoảng năm của lịch): ô hiện lý do bằng chữ
 * và đỏ viền. Ô BẮT BUỘC báo "" cho form (form tự báo thiếu ngày — không bao giờ gửi một ngày cũ mà người dùng không
 * chọn) và giữ chữ đã gõ sau khi rời ô; ô lọc `clearable` giữ nguyên bộ lọc đang áp và trả về bộ lọc khi rời ô. Ô form
 * không bắt buộc (`optional`) làm như ô bắt buộc — "" ở đó lại hợp lệ, nên form nghe `onRejectedChange` để chặn lưu.
 */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder = L.placeholder,
  clearable = false,
  optional = false,
  onRejectedChange,
  quickDates,
  quickKind,
  className,
  disabled,
  autoFocus,
  onBlur,
  ref,
  id,
  ...ariaProps
}: DatePickerProps) {
  const reasonId = useId();
  const { attachInput, keepCaret, label: fieldLabel } = useTypedField(ref);
  const [open, setOpen] = useState(false);
  /** Chữ đang gõ; null = không gõ, ô hiện đúng `value`. */
  const [draft, setDraft] = useState<string | null>(null);
  const [blurred, setBlurred] = useState(false);
  // Giá trị đổi từ bên ngoài (đặt lại, chọn trên lịch…) → bỏ chữ đang gõ; giá trị do chính ô báo thì không
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setDraft(null);
  }
  const selected = toDate(value);
  const minDate = toDate(min);
  const maxDate = toDate(max);
  const today = todayIso();
  const year = Number(today.slice(0, 4));
  const years = { min: year - DATE_PICKER_YEAR_SPAN.back, max: year + DATE_PICKER_YEAR_SPAN.ahead };
  const inRange = (day: string) => (!min || day >= min) && (!max || day <= max);
  const kind = quickKind ?? (max && max <= today ? "past" : "future");
  const quick = (quickDates ?? defaultQuickDates(today, kind)).filter((q) => inRange(q.value));

  // Ô lọc giữ bộ lọc đang áp khi chữ gõ chưa nhận được; ô form (bắt buộc hay `optional`) báo "" và giữ chữ.
  const keepsApplied = clearable && !optional;
  const canClear = clearable || optional;

  const text = draft ?? isoToDateText(value);
  const typedFull = draft !== null && draft.length === FULL_DATE_LENGTH;
  const typedDay = typedFull ? parseDateInput(draft, years) : null;
  // Lý do chữ khi ngày gõ không nhận được
  const reason = (() => {
    if (draft === null || draft === "") return null;
    if (typedFull && typedDay === null) return L.invalid(years.min, years.max);
    if (typedDay !== null && !inRange(typedDay))
      return L.outOfRange(min ? formatDate(min) : null, max ? formatDate(max) : null);
    if (!typedFull && blurred) return L.incomplete;
    return null;
  })();
  // Chữ đang hiện mà form không có: dở, không có thật, hay ngoài khoảng (lý do của chữ dở chỉ hiện sau khi rời ô).
  const rejected = draft !== null && draft !== "" && !(typedDay !== null && inRange(typedDay));
  const rejectedListener = useRef(onRejectedChange);
  useEffect(() => {
    rejectedListener.current = onRejectedChange;
  });
  useEffect(() => {
    if (!rejected) return;
    rejectedListener.current?.(true);
    return () => rejectedListener.current?.(false);
  }, [rejected]);

  const report = (next: string) => {
    setSynced(next);
    onChange(next);
  };
  const commit = (next: string) => {
    setDraft(null);
    report(next);
    setOpen(false);
  };

  const handleType = (input: HTMLInputElement) => {
    const masked = maskDateInput(input.value);
    keepCaret(input, masked);
    setDraft(masked);
    setBlurred(false);
    if (masked === "") {
      report("");
      return;
    }
    const day = parseDateInput(masked, years);
    if (day && inRange(day)) {
      report(day);
      return;
    }
    // Gõ dở / ngày không có thật / ngoài khoảng: ô BẮT BUỘC báo rỗng cho form (form tự kêu thiếu ngày, không bao giờ
    // gửi ngày cũ mà người dùng không chọn); ô lọc `clearable` giữ nguyên bộ lọc đang áp.
    if (!keepsApplied) report("");
  };

  return (
    <>
      <div
        className={cn(
          FORM_INPUT_CLASS,
          // FORM_INPUT_CLASS gives the border its colour only (the `Input` it is made for draws the line itself).
          "focus-within:border-brand focus-within:ring-brand/20 flex w-full items-center gap-1 border pr-1 tabular-nums focus-within:ring-3",
          "has-[input[aria-invalid=true]]:border-danger has-[input[aria-invalid=true]]:focus-within:border-danger has-[input[aria-invalid=true]]:focus-within:ring-danger/20",
          disabled && "pointer-events-none opacity-50",
          className,
        )}
      >
        <input
          id={id}
          ref={attachInput}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          autoFocus={autoFocus}
          disabled={disabled}
          value={text}
          placeholder={placeholder}
          onChange={(event) => handleType(event.target)}
          onBlur={() => {
            setBlurred(true);
            // Ô bắt buộc giữ chữ dở để người dùng thấy mình đã gõ gì và vì sao chưa nhận; ô lọc trả về bộ lọc đang áp.
            // Một ngày có thật mà ngoài min–max cũng là chữ chưa nhận: giữ lại cùng lý do, không xoá trắng ô.
            if (keepsApplied || (typedDay !== null && inRange(typedDay))) setDraft(null);
            onBlur?.();
          }}
          aria-label={ariaProps["aria-label"]}
          aria-describedby={
            [ariaProps["aria-describedby"], reason ? reasonId : null].filter(Boolean).join(" ") ||
            undefined
          }
          aria-invalid={ariaProps["aria-invalid"] || !!reason || undefined}
          className="placeholder:text-ink-tertiary min-w-0 flex-1 bg-transparent px-2.5 outline-none"
        />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={disabled}
              aria-label={fieldLabel ? L.openCalendarFor(fieldLabel) : L.openCalendar}
              className="text-ink-tertiary hover:text-ink-primary shrink-0"
            >
              <CalendarIcon className="size-3.5" aria-hidden />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto gap-0 p-0">
            <Calendar
              mode="single"
              locale={vi}
              captionLayout="dropdown"
              // Mặc định vi in "Th 2…" (dạng short) — tràn ô 28px, dính nhau; dạng narrow "T2…CN" vừa ô.
              formatters={{ formatWeekdayName: (date) => format(date, "EEEEE", { locale: vi }) }}
              selected={selected}
              // "Hôm nay" của lịch mặc định là ngày theo giờ máy; min / max và nút Hôm nay theo giờ Việt Nam.
              // Máy ngoài UTC+7 sẽ lệch một ngày trong một phần ngày và ô hôm nay bị khoá.
              today={toDate(today)}
              defaultMonth={selected ?? minDate}
              startMonth={new Date(years.min, 0)}
              endMonth={new Date(years.max, 11)}
              disabled={[
                ...(minDate ? [{ before: minDate }] : []),
                ...(maxDate ? [{ after: maxDate }] : []),
              ]}
              autoFocus
              onSelect={(date) => {
                if (date) commit(format(date, ISO_DATE));
                else if (canClear) commit("");
                else setOpen(false);
              }}
            />
            <div className="border-border-default flex flex-wrap items-center gap-1 border-t p-2">
              {quick.map((q) => (
                <Button
                  key={q.label}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => commit(q.value)}
                >
                  {q.label}
                </Button>
              ))}
              {canClear && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!selected}
                  onClick={() => commit("")}
                  className="ml-auto"
                >
                  {L.clear}
                </Button>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      {reason && (
        // `data-date-reason`: FormField hides its own message under the field while this one is shown (one line, not two).
        <p id={reasonId} data-date-reason className="text-danger mt-1 text-xs">
          {reason}
        </p>
      )}
    </>
  );
}
