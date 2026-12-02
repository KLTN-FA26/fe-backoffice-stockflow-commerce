import { X } from "lucide-react";

import { MOVE_LABELS } from "@/constants/move";

import { Button } from "@/components/ui/button";

import { CartonLine } from "./CartonLine";

import type { ScannedCarton } from "../types";

/**
 * Danh sách thùng sẽ chuyển (docs 11 §4.1 bước 1): mỗi thùng một dòng có vị trí đang nằm. Thùng BE vừa từ chối
 * (`details.lpn`) hoặc đã ở sẵn vị trí đích được đánh dấu `data-invalid` + LPN chữ đỏ (lý do nằm ở ô vị trí đích).
 */
export function ScannedCartons({
  cartons,
  flagged,
  disabled,
  onRemove,
}: {
  cartons: readonly ScannedCarton[];
  flagged: ReadonlySet<string>;
  disabled: boolean;
  onRemove: (lpn: string) => void;
}) {
  return (
    <section aria-label={MOVE_LABELS.cartonsTitle}>
      {cartons.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{MOVE_LABELS.cartonsEmpty}</p>
      ) : (
        <ul className="max-h-[320px] divide-y divide-(--table-line) overflow-y-auto">
          {cartons.map((carton) => (
            <CartonLine
              key={carton.lpn}
              lpn={carton.lpn}
              sku={carton.sku}
              lotNumber={carton.lotNumber}
              onHand={carton.onHand}
              locationCode={carton.locationCode}
              invalid={flagged.has(carton.lpn)}
              note={carton.sku === null ? MOVE_LABELS.unverified : undefined}
              action={
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-7"
                  disabled={disabled}
                  aria-label={MOVE_LABELS.remove(carton.lpn)}
                  onClick={() => onRemove(carton.lpn)}
                >
                  <X className="size-3.5" />
                </Button>
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
