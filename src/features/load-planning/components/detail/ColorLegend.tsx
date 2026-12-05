import { Eye } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { formatNumber } from "@/lib/format";

import { CopyButton } from "@/components/shared/CopyButton";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import type { LegendRow } from "@/features/load-planning/lib/box-colors";

const L = UI_LABELS.loadPlan.boxLegend;

/** Hộp con mắt: mã kiện (LPN, chưa có thì mã nhãn) của một dòng, mỗi mã một dòng, sao chép được. */
function CodesPopover({ row, carton }: { row: LegendRow; carton: string }) {
  if (row.codes.length === 0) return <span aria-hidden />;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-ink-tertiary hover:text-ink-primary size-6"
          aria-label={L.viewCodes(carton)}
        >
          <Eye className="size-3.5" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-1.5 p-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-ink-primary text-xs font-medium">{L.codesTitle(row.codes.length)}</p>
          <span className="text-ink-tertiary flex items-center gap-1 text-xs">
            {L.copyAll}
            <CopyButton value={row.codes.join("\n")} />
          </span>
        </div>
        <ul className="max-h-56 space-y-0.5 overflow-y-auto">
          {row.codes.map((code) => (
            <li key={code} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-ink-secondary truncate font-mono">{code}</span>
              <CopyButton value={code} />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Chú giải màu kiện của xe đang xem: bảng gọn, một dòng mỗi (đơn, loại thùng), cùng bảng màu với khung 3D
 * (`buildBoxColorMap`). Mọi dòng cùng một mặt hàng thì ghi mặt hàng MỘT lần dưới bảng; khác nhau thì thêm cột "Mặt hàng"
 * (tên ngắn, SKU ở chú thích khi rê chuột). Mã kiện nằm sau nút con mắt, không chen vào bảng.
 */
export function ColorLegend({
  rows,
  productNames,
}: {
  rows: readonly LegendRow[];
  /** Tên sản phẩm theo SKU (từ `packages[]`). */
  productNames?: ReadonlyMap<string, string>;
}) {
  if (rows.length === 0) return null;
  const skus = [...new Set(rows.map((row) => row.partName))];
  const single = skus.length === 1;
  const nameOf = (sku: string) => productNames?.get(sku);
  const head = "text-ink-tertiary text-[0.6875rem] font-medium tracking-wide uppercase";
  const cols = single
    ? "grid-cols-[auto_auto_minmax(0,1fr)_auto_auto]"
    : "grid-cols-[auto_auto_minmax(0,1fr)_auto_auto_minmax(0,1fr)]";
  return (
    <div className="space-y-1.5 text-xs">
      <div
        role="table"
        className={`text-ink-secondary grid max-w-3xl items-center gap-x-4 gap-y-1 ${cols}`}
      >
        <span className={head} aria-hidden />
        <span className={head}>{L.order}</span>
        <span className={head}>{L.carton}</span>
        <span className={`${head} text-right`}>{L.packages}</span>
        <span className={head} aria-hidden />
        {!single && <span className={head}>{L.product}</span>}
        {rows.map((row) => {
          const carton = L.cartonBySize(row.cartonCm);
          return (
            <div key={row.key} role="row" className="contents">
              <span
                aria-hidden
                className="border-border-default size-3 rounded-sm border"
                style={{ backgroundColor: row.color }}
              />
              <span className="text-ink-primary truncate font-mono">{row.order || L.noOrder}</span>
              <span className="text-ink-primary truncate">{carton}</span>
              <span className="text-ink-primary text-right tabular-nums">
                {formatNumber(row.packages)}
              </span>
              <CodesPopover row={row} carton={carton} />
              {!single && (
                <span className="truncate" title={row.partName}>
                  {nameOf(row.partName) ?? row.partName}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {single && (
        <p className="text-ink-tertiary">
          {L.singleProduct(nameOf(skus[0]) ? `${nameOf(skus[0])} (${skus[0]})` : skus[0])}
        </p>
      )}
    </div>
  );
}
