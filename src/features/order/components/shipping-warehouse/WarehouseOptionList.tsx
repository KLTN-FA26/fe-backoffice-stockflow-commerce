"use client";

import { cn } from "cn";
import { useId } from "react";

import { ORDER_SHIPPING_WAREHOUSE_LABELS } from "@/constants";
import { CodeText } from "@/components/shared/CodeText";
import { Badge } from "@/components/ui/badge";

import { isWarehouseSelectable, recommendedWarehouse } from "../../shipping-warehouse-rules";

import { CapacityDetails, CapacityWarnings, ProjectedFree } from "./WarehouseCapacity";
import { CannotPrint, PrintingDetails } from "./WarehousePrinting";

import type { ShippingWarehouseOption } from "../../shipping-warehouse-schemas";

const L = ORDER_SHIPPING_WAREHOUSE_LABELS.dialog;

interface WarehouseOptionListProps {
  /** Các kho theo thứ tự gợi ý của BE (tốt nhất đầu danh sách). */
  warehouses: readonly ShippingWarehouseOption[];
  value: string;
  /** Kho đang là kho xuất của đơn (nếu có). */
  chosenWarehouseId: string | null | undefined;
  onChange: (warehouseId: string) => void;
  error: string | undefined;
  /** BE `changeLock` ≠ NONE: chỉ xem, không chọn được kho nào. */
  disabled?: boolean;
}

const totalCartons = (option: ShippingWarehouseOption) =>
  option.lines.reduce((sum, line) => sum + line.cartons, 0);

/**
 * Danh sách kho để Điều phối chọn kho xuất (docs 17 §4.2 bước 2, KE-HOACH §5.1, HOP-DONG-API-1 §E5): mỗi kho một dòng theo đúng
 * thứ tự BE trả, kho đầu gắn nhãn "Gợi ý"; dòng chính "Có sẵn x/y thùng; thiếu z thùng phải sản xuất". Kho không in được
 * cả đơn: khoá, nói dòng nào và cách in gì (ADR-0023). Số m³ chỉ hiện khi BE
 * gửi (người có quyền xem sức chứa); cảnh báo thiếu chỗ là một câu duy nhất, luôn hiện, không chặn (BR-25). Mã kho, số
 * thùng từng dòng và các số sức chứa khác nằm trong "Chi tiết".
 */
export function WarehouseOptionList({
  warehouses,
  value,
  chosenWarehouseId,
  onChange,
  error,
  disabled = false,
}: WarehouseOptionListProps) {
  const group = useId();
  const recommended = warehouses.length > 1 ? recommendedWarehouse(warehouses) : null;
  return (
    <div role="radiogroup" aria-label={L.groupLabel} aria-disabled={disabled} className="space-y-2">
      {warehouses.map((option) => {
        const off = disabled || !isWarehouseSelectable(option, chosenWarehouseId);
        return (
          <div
            key={option.warehouseId}
            className={cn(
              "border-border-default rounded-[var(--r-sm)] border p-3",
              value === option.warehouseId && "border-ink-primary bg-bg-subtle",
            )}
          >
            <label
              className={cn("flex items-start gap-2.5", off ? "cursor-default" : "cursor-pointer")}
            >
              <input
                type="radio"
                name={group}
                value={option.warehouseId}
                checked={value === option.warehouseId}
                disabled={off}
                onChange={() => onChange(option.warehouseId)}
                className="accent-brand mt-1"
              />
              <span className="min-w-0 flex-1 space-y-1">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-ink-primary text-[0.8125rem] font-medium">
                    {option.warehouseName}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {option === recommended && <Badge variant="secondary">{L.recommended}</Badge>}
                    {option.warehouseId === chosenWarehouseId && (
                      <Badge variant="outline">{L.current}</Badge>
                    )}
                  </span>
                </span>
                <span className="text-ink-secondary block text-xs tabular-nums">
                  {L.available(option.availableCartons, totalCartons(option))}
                </span>
                <ProjectedFree option={option} />
                <CannotPrint option={option} />
              </span>
            </label>
            <div className="mt-1 space-y-1.5 pl-6">
              <CapacityWarnings option={option} />
              <details className="text-xs">
                <summary className="text-accent-text cursor-pointer select-none">
                  {L.details}
                </summary>
                <div className="mt-1.5 space-y-1.5">
                  <p className="text-ink-secondary">
                    {L.warehouseCode}:{" "}
                    <span className="text-ink-primary font-[family-name:var(--font-mono)]">
                      {option.warehouseCode}
                    </span>
                  </p>
                  <ul className="text-ink-secondary space-y-0.5 tabular-nums">
                    {option.lines.map((line) => (
                      <li key={line.lineId}>
                        <CodeText>
                          {L.lineAvailable(line.sku, line.availableCartons, line.cartons)}
                        </CodeText>
                      </li>
                    ))}
                  </ul>
                  <PrintingDetails option={option} />
                  <CapacityDetails option={option} />
                </div>
              </details>
            </div>
          </div>
        );
      })}
      {warehouses.length === 1 && warehouses[0]?.printsEveryLine && (
        <p className="text-ink-secondary text-xs">{L.singleHint}</p>
      )}
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
