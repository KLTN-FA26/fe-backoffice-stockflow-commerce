"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { cn } from "cn";

import {
  PRINT_LAYOUT_LABELS,
  PRINT_LAYOUTS,
  PRINT_MATRIX_LABELS as M,
  PRINT_SHAPE_LABELS,
} from "@/constants";

import { layoutName } from "@/lib/domain/print-layout";

import { cellIssues, cellKey, cellSummary, EMPTY_CELL } from "@/features/print-method/matrix";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

import { CellDialog } from "./CellDialog";

import type { CellDraft, MatrixDraft, MatrixRow } from "@/features/print-method/matrix";

interface Editing {
  key: string;
  row: MatrixRow;
  layout: string;
}

/**
 * Bảng ma trận: hàng = loại sản phẩm in (theo hình dạng), cột = kiểu vùng in. Ô tick = cách in in được cặp đó; tóm tắt
 * số đo + nút "Sửa số đo". Ô thiếu số đo bắt buộc hoặc bị BE trả lỗi → viền đỏ. Chỉ sửa bản nháp; lưu cùng cách in.
 */
export function MatrixTable({
  rows,
  draft,
  onChange,
  methodMax,
  errors,
  disabled,
  notice,
}: {
  rows: readonly MatrixRow[];
  draft: MatrixDraft;
  onChange: (next: MatrixDraft) => void;
  methodMax: number | null;
  errors: Readonly<Record<string, string>>;
  disabled: boolean;
  notice?: string;
}) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const set = (key: string, cell: CellDraft | null) => {
    const next = { ...draft };
    if (cell) next[key] = cell;
    else delete next[key];
    onChange(next);
  };
  const sorted = [...rows].sort(
    (a, b) => a.shape.localeCompare(b.shape) || a.code.localeCompare(b.code),
  );

  return (
    <DetailPanel title={M.title} description={M.description} flush>
      {notice && <p className="text-ink-tertiary px-4 py-2 text-xs">{notice}</p>}
      {sorted.length === 0 ? (
        <p className="text-ink-tertiary px-4 py-6 text-[0.8125rem]">{M.emptyTypes}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[0.8125rem]">
            <thead className="text-ink-primary bg-bg-subtle border-b border-(--table-line) text-left text-xs">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  {M.colType}
                </th>
                {PRINT_LAYOUTS.map((layout) => (
                  <th key={layout} scope="col" className="px-3 py-2 font-semibold">
                    {PRINT_LAYOUT_LABELS[layout]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-(--table-line)">
              {sorted.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="px-3 py-2 text-left align-top font-medium">
                    <span className="text-ink-primary block">{row.name}</span>
                    <span className="text-ink-tertiary text-xs">
                      {PRINT_SHAPE_LABELS[row.shape] ?? row.shape} · {row.code}
                      {row.inactive && ` · ${M.typeInactive}`}
                    </span>
                  </th>
                  {PRINT_LAYOUTS.map((layout) => {
                    const key = cellKey(row.id, layout);
                    const cell = draft[key];
                    const invalid =
                      cell != null &&
                      (errors[key] != null ||
                        Object.keys(cellIssues(cell, row.shape, layout, methodMax)).length > 0);
                    const label = M.enable(row.name, layoutName(row.shape, layout));
                    return (
                      <td key={layout} className="px-3 py-2 align-top">
                        <div
                          className={cn(
                            "flex flex-col gap-1 rounded-(--r-sm) p-1.5",
                            invalid && "ring-danger ring-1",
                          )}
                        >
                          <label className="flex items-center gap-2">
                            <Checkbox
                              aria-label={label}
                              checked={cell != null}
                              disabled={disabled}
                              onCheckedChange={(checked) =>
                                set(key, checked === true ? { ...EMPTY_CELL } : null)
                              }
                            />
                            <span className={cell ? "text-ink-primary" : "text-ink-tertiary"}>
                              {cell ? cellSummary(cell, row.shape, layout) || "—" : M.off}
                            </span>
                          </label>
                          {cell && invalid && (
                            <span className="text-danger text-xs">
                              {errors[key] ?? M.needsValues}
                            </span>
                          )}
                          {cell && !disabled && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 w-fit gap-1 px-1.5 text-xs"
                              aria-label={`${M.edit} — ${label}`}
                              onClick={() => setEditing({ key, row, layout })}
                            >
                              <Pencil className="size-3" aria-hidden />
                              {M.edit}
                            </Button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <CellDialog
        open={editing != null}
        title={
          editing
            ? M.cellTitle(editing.row.name, layoutName(editing.row.shape, editing.layout))
            : ""
        }
        shape={editing?.row.shape ?? ""}
        layout={editing?.layout ?? ""}
        methodMax={methodMax}
        initial={editing ? (draft[editing.key] ?? EMPTY_CELL) : EMPTY_CELL}
        serverError={editing ? errors[editing.key] : undefined}
        onApply={(cell) => {
          if (editing) set(editing.key, cell);
          setEditing(null);
        }}
        onCancel={() => setEditing(null)}
      />
    </DetailPanel>
  );
}
