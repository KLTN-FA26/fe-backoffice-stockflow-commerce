"use client";

import { useEffect, useRef } from "react";
import { Plus, X } from "lucide-react";

import { UI_LABELS } from "@/constants";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { ClipboardEvent, KeyboardEvent } from "react";

const P = UI_LABELS.warehouseMap.print;
/** Dấu tách khi dán nhiều mã — cùng dấu `parseLocationCodes` chấp nhận. */
const SEPARATORS = /[\s,;]+/;

/**
 * Danh sách mã vị trí từng dòng: mỗi mã một ô, Enter thêm dòng ngay dưới, "Thêm mã" thêm dòng cuối, dán nhiều mã tự tách
 * dòng. Giá trị form vẫn là chuỗi các dòng nối `\n` — schema / parser giữ nguyên.
 */
export function CodeListField({
  id,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  /** Id của ô đầu (nhãn của `FormField` trỏ vào). */
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  describedBy?: string;
}) {
  const rows = value.split("\n");
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  // Dòng cần focus sau lần render tới (thêm / bỏ dòng đổi giá trị form → render lại)
  const pendingFocus = useRef<number | null>(null);
  useEffect(() => {
    if (pendingFocus.current === null) return;
    inputs.current[pendingFocus.current]?.focus();
    pendingFocus.current = null;
  });
  const setFocusRow = (row: number) => {
    pendingFocus.current = row;
  };

  const write = (next: string[]) => onChange((next.length > 0 ? next : [""]).join("\n"));
  const insertAfter = (index: number, codes: string[] = [""]) => {
    write([...rows.slice(0, index + 1), ...codes, ...rows.slice(index + 1)]);
    setFocusRow(index + codes.length);
  };
  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      insertAfter(index);
    } else if (event.key === "Backspace" && rows[index] === "" && rows.length > 1) {
      event.preventDefault();
      write(rows.filter((_, at) => at !== index));
      setFocusRow(Math.max(0, index - 1));
    }
  };
  const onPaste = (index: number) => (event: ClipboardEvent<HTMLInputElement>) => {
    const codes = event.clipboardData.getData("text/plain").split(SEPARATORS).filter(Boolean);
    if (codes.length < 2) return;
    event.preventDefault();
    const [first = "", ...rest] = codes;
    const next = [...rows];
    next[index] = `${next[index] ?? ""}${first}`;
    write([...next.slice(0, index + 1), ...rest, ...next.slice(index + 1)]);
    setFocusRow(index + rest.length);
  };

  return (
    <div className="space-y-1.5">
      <ol className="max-h-56 space-y-1.5 overflow-y-auto">
        {rows.map((code, index) => (
          // Dòng không có id ổn định: vị trí là khoá (thêm / bỏ dòng dựng lại ô theo giá trị)
          <li key={index} className="flex items-center gap-1.5">
            <span className="text-ink-tertiary w-5 shrink-0 text-right text-xs tabular-nums">
              {index + 1}
            </span>
            <Input
              ref={(node) => {
                inputs.current[index] = node;
              }}
              id={index === 0 ? id : undefined}
              aria-label={P.codeRow(index + 1)}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              value={code}
              placeholder={P.codeRowPlaceholder}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                const next = [...rows];
                next[index] = event.target.value;
                write(next);
              }}
              onKeyDown={onKeyDown(index)}
              onPaste={onPaste(index)}
              className={`${FORM_INPUT_CLASS} font-mono uppercase placeholder:normal-case`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={P.removeCode(index + 1)}
              disabled={rows.length === 1 && code === ""}
              onClick={() => {
                write(rows.filter((_, at) => at !== index));
                setFocusRow(Math.min(index, rows.length - 2));
              }}
              className="text-ink-tertiary hover:text-ink-primary size-8 shrink-0"
            >
              <X className="size-3.5" />
            </Button>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => insertAfter(rows.length - 1)}
        className="text-ink-secondary hover:text-ink-primary ml-6.5"
      >
        <Plus className="size-3.5" /> {P.addCode}
      </Button>
    </div>
  );
}
