"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";

import { formatDateTime } from "@/lib/format/date";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { useBudgetSetting } from "../queries";
import { combinedOverrunPercent, percentText } from "../selectors";
import { BudgetSettingDialog } from "./BudgetSettingDialog";
import { FREIGHT_SETTINGS_COPY } from "./copy";

/**
 * % dự phòng và ngưỡng duyệt vượt ngân sách (VC-4, VC-12, VC-14): mọi người giữ `…:READ` xem (Sale chỉ xem), người giữ
 * `…:UPDATE` (Quản lý kinh doanh) thấy nút "Sửa" trên thanh tiêu đề. Kèm câu tính sẵn: giá thật phải vượt ước tính gốc bao
 * nhiêu mới cần duyệt.
 */
export function BudgetSettingsCard({ canEdit }: { canEdit: boolean }) {
  const query = useBudgetSetting(true);
  const [editing, setEditing] = useState(false);
  if (query.isError)
    return (
      <LoadErrorState
        inline
        error={query.error}
        copy={FREIGHT_SETTINGS_COPY}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const setting = query.data;
  return (
    <DetailPanel
      title={L.budgetTitle}
      description={canEdit ? L.budgetDescription : `${L.budgetDescription} ${L.readOnlyBudget}`}
      actions={
        canEdit ? (
          <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" aria-hidden /> {L.edit}
          </Button>
        ) : undefined
      }
    >
      <FactGrid columns={3}>
        <Fact label={L.contingency}>{percentText(setting.contingencyPercent)}</Fact>
        <Fact label={L.threshold}>{percentText(setting.overrunThresholdPercent)}</Fact>
        <Fact label={L.updated}>
          {setting.updatedAt ? formatDateTime(setting.updatedAt) : L.never}
          {setting.updatedByName && (
            <span className="text-ink-tertiary block font-normal">{setting.updatedByName}</span>
          )}
        </Fact>
      </FactGrid>
      <p className="text-ink-secondary mt-4 text-[0.8125rem]">
        {L.combined(
          percentText(
            combinedOverrunPercent(setting.contingencyPercent, setting.overrunThresholdPercent),
          ),
        )}
      </p>
      {editing && <BudgetSettingDialog setting={setting} onClose={() => setEditing(false)} />}
    </DetailPanel>
  );
}
