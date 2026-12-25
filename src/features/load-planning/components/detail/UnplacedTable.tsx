"use client";

import { useState } from "react";

import { LOAD_PLAN_UNPLACED_REASON_LABELS, UI_LABELS } from "@/constants";
import { formatFixed } from "@/lib/format";
import { formatNominalCm } from "@/features/load-planning/lib/dims";
import { groupUnplacedParcels } from "@/features/load-planning/lib/unplaced-groups";
import { parcelDisplayCode } from "@/components/shared/ParcelCode";
import { CELL } from "@/components/shared/column-helpers";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { UnplacedCodesDialog } from "./UnplacedCodesDialog";

import type { UnplacedGroup } from "@/features/load-planning/lib/unplaced-groups";
import type { PlanParcel } from "@/features/load-planning/plan-types";

const U = UI_LABELS.loadPlan.detail.unplaced;

/**
 * Bảng kiện chưa xếp: các kiện giống hệt nhau (SKU, mô tả, D×R×C, khối lượng, lý do) gom MỘT dòng kèm số kiện; "Xem n mã"
 * mở danh sách mã từng kiện (sao chép được, chọn từng kiện để đưa lại vào xe). Có ô chọn cả nhóm khi được đưa lại vào xe.
 * Lý do rỗng = chưa tính xếp xe (BE chỉ ghi lý do khi tính xong).
 */
export function UnplacedTable({
  parcels,
  returnable,
  selected,
  onToggle,
}: {
  parcels: readonly PlanParcel[];
  /** Hiện ô chọn kiện để đưa lại vào xe. */
  returnable: boolean;
  selected: ReadonlySet<string>;
  onToggle: (packageId: string) => void;
}) {
  const groups = groupUnplacedParcels(parcels);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = groups.find((g) => g.key === openKey);
  // Ô nhóm: đã chọn hết thì bỏ hết, còn lại thì chọn nốt phần chưa chọn
  const toggleGroup = (group: UnplacedGroup) => {
    const ids = group.parcels.map((p) => p.packageId);
    const all = ids.every((id) => selected.has(id));
    for (const id of ids) if (selected.has(id) === all) onToggle(id);
  };
  return (
    <div className="border-border-default overflow-x-auto rounded border">
      <Table>
        <TableHeader>
          <TableRow>
            {returnable && <TableHead className="w-8" />}
            <TableHead>{U.parcel}</TableHead>
            <TableHead>{U.reasonColumn}</TableHead>
            <TableHead className="text-right">{U.dimensions}</TableHead>
            <TableHead className="text-right">{U.weight}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {groups.map((group) => {
            const count = group.parcels.length;
            const picked = group.parcels.filter((p) => selected.has(p.packageId)).length;
            return (
              <TableRow key={group.key}>
                {returnable && (
                  <TableCell>
                    <Checkbox
                      checked={picked === count}
                      onCheckedChange={() => toggleGroup(group)}
                      aria-label={
                        count === 1
                          ? `${U.selectToReturn}: ${parcelDisplayCode(group.parcels[0])}`
                          : U.selectGroupToReturn(group.partName, count)
                      }
                    />
                  </TableCell>
                )}
                <TableCell className="text-[0.8125rem]">
                  <span className="font-medium">{group.partName}</span>
                  {group.productName && (
                    <span className="text-ink-secondary ml-2 text-xs">{group.productName}</span>
                  )}
                  {count === 1 ? (
                    <span className="text-ink-tertiary ml-2 font-mono text-xs">
                      {parcelDisplayCode(group.parcels[0])}
                    </span>
                  ) : (
                    <>
                      <span className="ml-2 text-xs font-medium tabular-nums">
                        · {U.parcelCount(count)}
                      </span>
                      {returnable && picked > 0 && picked < count && (
                        <span className="text-ink-tertiary ml-2 text-xs">
                          ({U.selectedOfGroup(picked, count)})
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="ml-2 h-auto p-0 text-xs"
                        onClick={() => setOpenKey(group.key)}
                      >
                        {U.viewCodes(count)}
                      </Button>
                    </>
                  )}
                </TableCell>
                <TableCell className="text-warning-ink text-[0.8125rem]">
                  {group.reason ? LOAD_PLAN_UNPLACED_REASON_LABELS[group.reason] : U.notCalculated}
                </TableCell>
                <TableCell className={`text-right whitespace-nowrap ${CELL.number}`}>
                  {formatNominalCm({ l: group.lengthMm, w: group.widthMm, h: group.heightMm })}
                </TableCell>
                <TableCell className={`text-right ${CELL.name} tabular-nums`}>
                  {count === 1 ? (
                    formatFixed(group.weightKg, 1)
                  ) : (
                    <>
                      {U.weightEach(formatFixed(group.weightKg, 1))}
                      <span className={`${CELL.sub} block font-normal`}>
                        ({U.weightTotal(formatFixed(group.totalWeightKg, 1))})
                      </span>
                    </>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {open && (
        <UnplacedCodesDialog
          group={open}
          returnable={returnable}
          selected={selected}
          onToggle={onToggle}
          onClose={() => setOpenKey(null)}
        />
      )}
    </div>
  );
}
