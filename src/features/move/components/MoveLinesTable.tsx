"use client";

import { cn } from "cn";
import { Package, Plus, X } from "lucide-react";

import { MOVE_LABELS, MOVE_LIMITS } from "@/constants/move";

import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

import { destinationProblem, normalizeLocation } from "../selectors";
import { DestinationCell } from "./DestinationCell";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { ScannedCarton } from "../types";

const MONO = "font-[family-name:var(--font-mono)]";
// Bảng lệnh không phân trang: thùng + dòng trống không vượt số thùng tối đa của một lần chuyển (nút "+" khoá khi đủ)
const ALL_ROWS = MOVE_LIMITS.lpnsMax;

/** Một dòng của bảng: thùng đã thêm, hoặc dòng trống đang chọn LPN. */
type Line = { kind: "carton"; carton: ScannedCarton } | { kind: "draft"; id: string };

export interface MoveLinesTableProps {
  cartons: readonly ScannedCarton[];
  /** Id các dòng trống (thêm bằng "+") — mỗi dòng một ô LPN. */
  drafts: readonly string[];
  /** Ô LPN của dòng trống thứ `index` (đếm cả các dòng thùng phía trên). */
  renderDraft: (id: string, row: number) => ReactNode;
  destinations: Readonly<Record<string, string>>;
  /** Vị trí dùng được của kho (không khu tập kết) — mỗi dòng bỏ vị trí đang nằm của chính nó. */
  options: readonly string[];
  prefix: string;
  /** Dòng đang chọn đích — bản đồ chọn đích cho dòng này. */
  active: string | null;
  /** Lỗi BE theo dòng (nhóm đích bị từ chối). */
  rejected: Readonly<Record<string, string>>;
  disabled: boolean;
  onOpen: (lpn: string) => void;
  onChange: (lpn: string, code: string) => void;
  onApplyToEmpty: (code: string) => void;
  onRemove: (lpn: string) => void;
  onRemoveDraft: (id: string) => void;
  /** Nút "+" trên đầu bảng: thêm một dòng trống. */
  onAdd: () => void;
  /** Nút của form (Huỷ / Chuyển thùng) trên đầu bảng, trước nút "+" (nút "+" ngoài cùng bên phải). */
  actions?: ReactNode;
}

/**
 * Bảng lệnh chuyển (docs 11 §4.1) nhập như bảng tính: có header cột, mỗi thùng một dòng với ô "Chuyển tới" riêng. Nút
 * "+" trên đầu thêm dòng trống — ô LPN của dòng là combobox: gõ tìm / chọn thùng trong kho hoặc dùng mã gõ tay. Dòng có
 * lỗi (đích sai kho, trùng chỗ đang nằm, BE từ chối) tô đỏ LPN, lý do dưới ô đích.
 */
export function MoveLinesTable(props: MoveLinesTableProps) {
  const { cartons, destinations, disabled } = props;
  const missing = cartons.filter((c) => normalizeLocation(destinations[c.lpn] ?? "") === "");
  const problemOf = (carton: ScannedCarton) =>
    props.rejected[carton.lpn] ??
    destinationProblem(carton, destinations[carton.lpn] ?? "", props.prefix);
  const canAdd = cartons.length + props.drafts.length < MOVE_LIMITS.lpnsMax;
  const lines: Line[] = [
    ...cartons.map((carton) => ({ kind: "carton" as const, carton })),
    ...props.drafts.map((id) => ({ kind: "draft" as const, id })),
  ];
  const rowNo = (line: Line) => lines.indexOf(line) + 1;
  const carton = (line: Line) => (line.kind === "carton" ? line.carton : null);

  const columns: ColumnDef<Line>[] = [
    {
      // Chọn dòng cho bản đồ: bản đồ chọn đích cho dòng đang tick
      key: "pick",
      header: "",
      className: "w-10",
      cell: (line) =>
        line.kind === "carton" && (
          <input
            type="radio"
            name="move-map-row"
            className="accent-brand size-4 cursor-pointer align-middle"
            checked={props.active === line.carton.lpn}
            disabled={disabled}
            aria-label={MOVE_LABELS.mapRowFor(line.carton.lpn)}
            onChange={() => props.onOpen(line.carton.lpn)}
          />
        ),
    },
    {
      // Số thứ tự dòng (cả dòng trống) — như cột số của bảng tính
      key: "no",
      header: MOVE_LABELS.rowNo,
      align: "center",
      // DataTable chỉ căn giữa header với `align: "center"` — ô thân cần `text-center`
      className: "w-12 text-center",
      cell: (line) => (
        <span className={cn(MONO, "text-ink-secondary tabular-nums")}>{rowNo(line)}</span>
      ),
    },
    {
      key: "lpn",
      header: MOVE_LABELS.lpn,
      cell: (line) => {
        if (line.kind === "draft")
          return props.renderDraft(line.id, cartons.length + props.drafts.indexOf(line.id) + 1);
        const c = line.carton;
        return (
          <span
            className={cn(
              MONO,
              "inline-flex items-center gap-1.5 font-medium",
              problemOf(c) ? "text-danger" : "text-ink-primary",
            )}
          >
            {c.lpn}
          </span>
        );
      },
    },
    {
      key: "goods",
      header: MOVE_LABELS.goods,
      cell: (line) => {
        const c = carton(line);
        if (!c) return null;
        return c.sku === null ? (
          <span className="text-ink-tertiary">{MOVE_LABELS.unverified}</span>
        ) : (
          <span className="flex flex-col">
            <span className={MONO}>{c.sku}</span>
            {c.lotNumber && (
              <span className="text-ink-tertiary text-xs">{MOVE_LABELS.lotOf(c.lotNumber)}</span>
            )}
          </span>
        );
      },
    },
    {
      key: "onHand",
      header: MOVE_LABELS.onHand,
      align: "right",
      cell: (line) => {
        const c = carton(line);
        return (
          c && <span className={cn(MONO, "tabular-nums")}>{c.onHand ?? MOVE_LABELS.missing}</span>
        );
      },
    },
    {
      key: "from",
      header: MOVE_LABELS.currentAt,
      cell: (line) => {
        const c = carton(line);
        return c && <span className={MONO}>{c.locationCode ?? MOVE_LABELS.missing}</span>;
      },
    },
    {
      key: "to",
      header: MOVE_LABELS.toLocation,
      cell: (line) => {
        const c = carton(line);
        if (!c) return null;
        const value = destinations[c.lpn] ?? "";
        const here = c.locationCode ? normalizeLocation(c.locationCode) : null;
        const othersEmpty = missing.some((m) => m.lpn !== c.lpn);
        return (
          <DestinationCell
            lpn={c.lpn}
            value={value}
            options={props.options.filter((code) => code !== here)}
            problem={problemOf(c)}
            disabled={disabled}
            onOpen={() => props.onOpen(c.lpn)}
            onChange={(code) => props.onChange(c.lpn, code)}
            onApplyToEmpty={
              normalizeLocation(value) !== "" && othersEmpty
                ? () => props.onApplyToEmpty(value)
                : undefined
            }
          />
        );
      },
    },
    {
      key: "actions",
      header: MOVE_LABELS.actions,
      align: "center",
      cell: (line) => {
        // Dòng duy nhất của bảng không bỏ được — bảng luôn còn một dòng để nhập
        if (lines.length === 1 && line.kind === "draft") return null;
        const label =
          line.kind === "draft" ? MOVE_LABELS.cancelRow : MOVE_LABELS.remove(line.carton.lpn);
        return (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="text-ink-secondary hover:text-danger size-7"
            disabled={disabled}
            aria-label={label}
            title={label}
            onClick={() =>
              line.kind === "draft" ? props.onRemoveDraft(line.id) : props.onRemove(line.carton.lpn)
            }
          >
            <X className="size-3.5" />
          </Button>
        );
      },
    },
  ];

  return (
    // Bảng nhập liệu: thân luôn trắng. DataTable tô `bg-subtle` cho dòng hover / dòng chứa `[aria-expanded]` (menu mở) —
    // ô combobox luôn có `aria-expanded` nên mọi dòng sẽ xám; selector có `[data-slot]` để mạnh hơn luật đó
    <section
      aria-label={MOVE_LABELS.cartonsTitle}
      className="[&_tbody_tr[data-slot]]:bg-bg-surface [&_tbody_tr[data-slot]_td[data-slot]]:bg-bg-surface space-y-2"
    >
      <div className="flex items-center gap-3">
        <h2 className="text-ink-primary flex flex-1 items-center gap-2 text-base font-semibold">
          <Package className="size-4" aria-hidden />
          {MOVE_LABELS.cartonsTitle}
          {cartons.length > 0 && (
            <span className="text-ink-secondary font-normal tabular-nums">
              · {MOVE_LABELS.cartonsCount(cartons.length)}
            </span>
          )}
        </h2>
        {props.actions}
        {/* Nút "+" nhỏ chỉ có icon — nhãn đầy đủ ở aria-label / tooltip */}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="bg-bg-surface size-8 rounded-(--action-radius)"
          disabled={disabled || !canAdd}
          aria-label={MOVE_LABELS.addRow}
          title={MOVE_LABELS.addRow}
          onClick={props.onAdd}
        >
          <Plus className="size-4" />
        </Button>
      </div>
      <DataTable
        data={lines}
        columns={columns}
        rowKey={(line) => (line.kind === "draft" ? `draft-${line.id}` : line.carton.lpn)}
        // Không caption, không phân trang → không có chân bảng; tên bảng đã ở tiêu đề mục (aria-label của section)
        flagRow={(line) => line.kind === "carton" && Boolean(problemOf(line.carton))}
        onRowClick={(line) => line.kind === "carton" && props.onOpen(line.carton.lpn)}
        pageSize={ALL_ROWS}
        emptyState={
          <EmptyState
            className="rounded-none border-0 bg-transparent whitespace-normal"
            title={MOVE_LABELS.cartonsEmpty}
          />
        }
      />
    </section>
  );
}
