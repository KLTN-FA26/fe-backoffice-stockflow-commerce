"use client";

import { useId, useState } from "react";

import { WORK_QUEUE_LABELS as L } from "@/constants/labels-work-queue";

import { MoreToggle } from "@/components/shared/MoreToggle";

import { buildWorkAreas } from "../../work-home";
import { WorkAreaCard } from "./WorkAreaCard";
import { WorkGrid } from "./WorkGrid";

import type { WorkRowState } from "../../work-home";

/** "N mục không có việc ▾" dưới lưới việc: đóng mặc định, mở ra là các hàng 0 theo phân hệ (vẫn mở được danh sách). */
export function WorkIdleRows({ rows }: { rows: readonly WorkRowState[] }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (rows.length === 0) return null;
  const cells = buildWorkAreas(rows).map(
    (model) =>
      function IdleCell(className: string) {
        return (
          <WorkAreaCard
            key={model.area.key}
            model={model}
            className={className}
            idPrefix="work-idle"
          />
        );
      },
  );
  return (
    <div className="mt-3">
      <MoreToggle
        label={L.idle(rows.length)}
        openLabel={L.idle(rows.length)}
        open={open}
        onOpenChange={setOpen}
        controls={panelId}
        className="text-ink-secondary"
      />
      <div id={panelId} hidden={!open} className="mt-2">
        {open && <WorkGrid cells={cells} />}
      </div>
    </div>
  );
}
