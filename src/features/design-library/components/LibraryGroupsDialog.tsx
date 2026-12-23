"use client";

import { DESIGN_LIBRARY_LABELS as L } from "@/constants";

import { FormDialog } from "@/components/shared/FormDialog";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { LibraryGroupRow } from "./LibraryGroupRow";

import type { DesignLibraryKind } from "@/constants";
import type { LibraryActions } from "@/features/design-library/lifecycle";
import type { LibraryGroup } from "@/features/design-library/types";

/** Nhóm của loại đang mở: đổi tên, đổi thứ tự từng dòng, dòng cuối thêm nhóm mới. Nhóm không xoá được (BE không có). */
export function LibraryGroupsDialog({
  kind,
  groups,
  can,
  onClose,
}: {
  kind: DesignLibraryKind;
  groups: readonly LibraryGroup[];
  can: LibraryActions;
  onClose: () => void;
}) {
  return (
    <FormDialog open onOpenChange={(next) => !next && onClose()} className="sm:max-w-[600px]">
      <DialogHeader className="border-border-default border-b px-[18px] py-4">
        <DialogTitle className="text-ink-primary font-[family-name:var(--font-display)] text-[1.05rem] leading-tight font-semibold">
          {L.groupsTitle[kind]}
        </DialogTitle>
      </DialogHeader>
      <div className="max-h-[70dvh] overflow-y-auto px-[18px] py-4">
        <DialogDescription className="text-ink-secondary mb-2 text-[0.875rem] leading-relaxed">
          {L.groupsDescription}
        </DialogDescription>
        <div className="divide-y divide-(--table-line)">
          {groups.map((group) => (
            <LibraryGroupRow key={group.id} kind={kind} group={group} disabled={!can.update} />
          ))}
          {can.create && <LibraryGroupRow kind={kind} group={null} />}
        </div>
      </div>
    </FormDialog>
  );
}
