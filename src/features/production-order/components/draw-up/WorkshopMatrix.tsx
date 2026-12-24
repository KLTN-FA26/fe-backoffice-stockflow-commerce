"use client";

import { useId } from "react";

import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";

import { allCartons, printsOf } from "@/features/production-order/workshop-choice";

import { Checkbox } from "@/components/ui/checkbox";

import { WorkshopMatrixRow } from "./WorkshopMatrixRow";

import type { WorkshopDraft } from "@/features/production-order/workshop-choice";
import type { WorkshopOption } from "@/features/production-order/workshop-choice-schemas";

// Lề ô 14px như bảng "Dòng cần sản xuất" ngay trên
const TH = "text-ink-primary px-3.5 py-2 text-left align-top text-xs font-semibold";

/**
 * Bảng chọn xưởng khi kho có nhiều xưởng đang dùng (ADR-0023): mỗi xưởng một cột dữ kiện để so, Điều phối chọn một xưởng,
 * tick dòng và nhập số thùng giao. Không xếp hạng, không chọn sẵn xưởng nào.
 */
export function WorkshopMatrix({
  options,
  draft,
  onChange,
}: {
  options: readonly WorkshopOption[];
  draft: WorkshopDraft;
  onChange: (next: WorkshopDraft) => void;
}) {
  const name = useId();
  const chosen = options.find((option) => option.workshopId === draft.workshopId);
  const all = chosen ? allCartons(chosen) : {};
  const allTicked =
    Object.keys(all).length > 0 && Object.keys(all).every((id) => draft.cartons[id] !== undefined);
  const setLine = (orderLineId: string, value: string | null) => {
    const { [orderLineId]: _dropped, ...rest } = draft.cartons;
    onChange({ ...draft, cartons: value === null ? rest : { ...rest, [orderLineId]: value } });
  };
  return (
    <div className="border-border-default overflow-x-auto rounded-(--section-radius) border">
      <table className="w-full text-[0.8125rem]">
        <caption className="sr-only">{L.options}</caption>
        <thead className="bg-bg-subtle border-b border-(--table-line)">
          <tr>
            <th scope="col" className={TH}>
              {L.column.sku}
            </th>
            <th scope="col" className={`${TH} text-right`}>
              {L.column.lacking}
            </th>
            {options.map((option) => (
              <th key={option.workshopId} scope="col" className={TH}>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="radio"
                    name={name}
                    aria-label={option.workshopName}
                    checked={option.workshopId === draft.workshopId}
                    onChange={() => onChange({ workshopId: option.workshopId, cartons: {} })}
                    className="accent-brand mt-0.5"
                  />
                  <span>
                    <span className="text-ink-primary block text-[0.8125rem] font-semibold">
                      {option.workshopName}
                    </span>
                    <span className="text-ink-secondary block font-normal">
                      {L.leadDays(option.standardLeadDays)} · {L.prints(printsOf(option))}
                    </span>
                  </span>
                </label>
              </th>
            ))}
            <th scope="col" className={`${TH} w-44`}>
              <span className="block">{L.column.cartons}</span>
              <label className="text-ink-secondary mt-1 flex items-center gap-2 font-normal">
                <Checkbox
                  checked={allTicked}
                  disabled={!chosen || Object.keys(all).length === 0}
                  onCheckedChange={(on) => onChange({ ...draft, cartons: on === true ? all : {} })}
                />
                {L.giveAll}
              </label>
            </th>
          </tr>
        </thead>
        <tbody>
          {(options[0]?.lines ?? []).map((row) => (
            <WorkshopMatrixRow
              key={row.orderLineId}
              row={row}
              options={options}
              canGive={!!chosen?.lines.find((l) => l.orderLineId === row.orderLineId)?.printable}
              value={draft.cartons[row.orderLineId]}
              onChange={(value) => setLine(row.orderLineId, value)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
