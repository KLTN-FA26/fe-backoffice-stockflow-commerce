"use client";

import { UI_LABELS } from "@/constants";
import { parcelDisplayCode } from "@/components/shared/ParcelCode";
import { CopyButton } from "@/components/shared/CopyButton";
import { DialogScrollArea } from "@/components/shared/DialogScrollArea";
import { LayeredDialogContent } from "@/components/shared/LayeredDialogContent";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { UnplacedGroup } from "@/features/load-planning/lib/unplaced-groups";

const U = UI_LABELS.loadPlan.detail.unplaced;

/**
 * Mã của từng kiện trong một nhóm kiện chưa xếp giống nhau: chữ đơn cách (monospace) để chọn / sao chép, và — khi được
 * đưa lại vào xe — ô chọn từng kiện như ở dòng đơn trước khi gom (cùng `selected` / `onToggle` của khay).
 */
export function UnplacedCodesDialog({
  group,
  returnable,
  selected,
  onToggle,
  onClose,
}: {
  group: UnplacedGroup;
  returnable: boolean;
  selected: ReadonlySet<string>;
  onToggle: (packageId: string) => void;
  onClose: () => void;
}) {
  const count = group.parcels.length;
  const codes = group.parcels.map(parcelDisplayCode);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <LayeredDialogContent className="border-border-default bg-bg-surface gap-0 rounded-[var(--r-xl)] border p-0 shadow-[var(--sh-lg)] ring-0 sm:max-w-[520px]">
        <DialogHeader className="border-border-default border-b px-[18px] py-4">
          <DialogTitle className="text-ink-primary font-[family-name:var(--font-display)] text-[1.05rem] leading-tight font-semibold">
            {U.codesTitle(group.partName, count)}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 px-[18px] py-[18px]">
          <DialogDescription className="text-ink-secondary text-[0.875rem] leading-relaxed">
            {U.codesDescription}
          </DialogDescription>
          <div className="flex items-center gap-1 text-[0.8125rem]">
            <span>{U.copyAll(count)}</span>
            <CopyButton value={codes.join("\n")} />
          </div>
          <DialogScrollArea>
            <ul className="divide-border-default divide-y">
              {group.parcels.map((parcel, index) => (
                <li key={parcel.packageId} className="flex items-center gap-2 py-1.5">
                  {returnable && (
                    <Checkbox
                      checked={selected.has(parcel.packageId)}
                      onCheckedChange={() => onToggle(parcel.packageId)}
                      aria-label={`${U.selectToReturn}: ${codes[index]}`}
                    />
                  )}
                  <span className="font-mono text-xs select-all">{codes[index]}</span>
                  <CopyButton value={codes[index]} />
                </li>
              ))}
            </ul>
          </DialogScrollArea>
        </div>
        <DialogFooter className="border-border-default bg-bg-subtle mx-0 mb-0 rounded-b-[var(--r-xl)] border-t px-[18px] py-[14px]">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            {U.close}
          </Button>
        </DialogFooter>
      </LayeredDialogContent>
    </Dialog>
  );
}
