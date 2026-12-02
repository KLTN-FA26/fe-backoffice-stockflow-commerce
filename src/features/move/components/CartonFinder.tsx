"use client";

import { useState } from "react";
import { ChevronDown, Search } from "lucide-react";

import { MOVE_LABELS, MOVE_LIMITS } from "@/constants/move";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { FORM_INPUT_CLASS } from "@/components/shared/form-control-classes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCartonSearch } from "../queries";
import { cartonSearchParams, cartonsInWarehouse, normalizeLpn } from "../selectors";
import { CartonLine } from "./CartonLine";

import type { Carton } from "../types";

type FinderProps = {
  prefix: string;
  added: ReadonlySet<string>;
  disabled: boolean;
  onAdd: (carton: Carton) => void;
};

/**
 * Tìm thùng khi không có tem LPN để quét (docs 11 §4.1 bước 1): SKU → thùng của SKU nằm ở đâu; mã vị trí của kho → vị
 * trí đang chứa thùng nào. Thu gọn mặc định — quét LPN là đường chính. Chỉ thùng IN_STOCK của kho đang làm việc; thùng
 * giữ cho đơn (BR-05) không thêm được, nói rõ lý do.
 */
export function CartonFinder(props: FinderProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="move-finder-panel"
        onClick={() => setOpen((value) => !value)}
        className="text-accent-text focus-visible:ring-border-strong inline-flex items-center gap-1.5 rounded-(--r-sm) text-[0.8125rem] hover:underline focus-visible:ring-2 focus-visible:outline-none"
      >
        <Search className="size-3.5" aria-hidden />
        {MOVE_LABELS.finderToggle}
        <ChevronDown
          className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && <FinderBody {...props} />}
    </div>
  );
}

function FinderBody({ prefix, added, disabled, onAdd }: FinderProps) {
  const [term, setTerm] = useState("");
  const query = cartonSearchParams(useDebouncedValue(term, MOVE_LIMITS.searchDebounceMs), prefix);
  const cartons = useCartonSearch(query, true);
  const rows = cartons.data ? cartonsInWarehouse(cartons.data.items, prefix) : [];
  const note = "text-ink-secondary text-[0.8125rem]";
  return (
    <section id="move-finder-panel" aria-label={MOVE_LABELS.finderTitle} className="space-y-2">
      <div className="space-y-1.5">
        <Label htmlFor="move-finder">{MOVE_LABELS.finderSearch}</Label>
        <Input
          id="move-finder"
          className={FORM_INPUT_CLASS}
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          autoComplete="off"
          autoFocus
          aria-describedby="move-finder-help"
        />
        <p id="move-finder-help" className="text-ink-tertiary text-xs">
          {MOVE_LABELS.finderHelp}
        </p>
      </div>
      {cartons.isFetching && <p className={note}>{MOVE_LABELS.finderLoading}</p>}
      {cartons.isError && <p className={note}>{MOVE_LABELS.finderUnavailable}</p>}
      {cartons.isSuccess && rows.length === 0 && <p className={note}>{MOVE_LABELS.finderEmpty}</p>}
      {rows.length > 0 && (
        <ul
          aria-label={MOVE_LABELS.finderTitle}
          className="border-border-default max-h-[280px] divide-y divide-(--table-line) overflow-y-auto rounded-(--r-sm) border px-3"
        >
          {rows.map((carton) => {
            const isAdded = added.has(normalizeLpn(carton.lpn));
            const held = carton.reserved > 0;
            return (
              <CartonLine
                key={carton.lpn}
                lpn={carton.lpn}
                sku={carton.sku}
                lotNumber={carton.lotNumber}
                onHand={carton.onHand}
                locationCode={carton.locationCode}
                note={held ? MOVE_LABELS.finderHeld : undefined}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-(--r-sm)"
                    disabled={disabled || isAdded || held}
                    // Thùng giữ cho đơn: nói lý do thay vì nút xám câm (BR-05).
                    title={held ? MOVE_LABELS.finderHeld : undefined}
                    aria-label={`${isAdded ? MOVE_LABELS.finderAdded : MOVE_LABELS.finderAdd} ${carton.lpn}`}
                    onClick={() => onAdd(carton)}
                  >
                    {isAdded ? MOVE_LABELS.finderAdded : MOVE_LABELS.finderAdd}
                  </Button>
                }
              />
            );
          })}
        </ul>
      )}
      {cartons.data?.hasNext && (
        <p className="text-ink-tertiary text-xs">{MOVE_LABELS.finderTruncated}</p>
      )}
    </section>
  );
}
