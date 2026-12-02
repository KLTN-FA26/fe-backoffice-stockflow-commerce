"use client";

import { ASSISTANT_PERMISSIONS } from "@/constants/assistant";
import { USAGE_LABELS } from "@/constants/labels-assistant-admin";

import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ListFilterColumn, ListToolbar } from "@/components/shared/ListToolbar";
import { useAssistantUi } from "@/providers/assistant-ui";

import { useAssistantGate } from "../../gate";
import { featureLabel, usageRoleLabel } from "../../selectors-admin";

import { USAGE_COPY } from "./admin-copy";
import { UsageBody } from "./UsageBody";
import { UsageRangePicker } from "./UsageRangePicker";
import { useUsageState } from "./useUsageState";

import type { UsageState } from "./useUsageState";

const L = USAGE_LABELS;

/** Lọc tính năng / vai trò (FE, trên số liệu đã tải): hai cột trong bảng "Bộ lọc", chip cho lọc đang bật. */
function UsageToolbar({ s }: { s: UsageState }) {
  const featureOptions = s.featureKeys.map((key) => ({ value: key, label: featureLabel(key) }));
  const roleOptions = s.roleOptions.map((role) => ({ value: role, label: usageRoleLabel(role) }));
  const chip = (label: string, values: string[], name: (v: string) => string, clear: () => void) =>
    values.length > 0
      ? [{ label, value: values.map(name).join(", "), active: true, onClear: clear }]
      : [];
  return (
    <ListToolbar<never, never, never>
      controlsIn="summary"
      filterPanel={
        <>
          <ListFilterColumn
            title={L.feature}
            searchPlaceholder={L.searchFeature}
            emptyText={L.emptyOption}
            options={featureOptions}
            isChecked={(value) => s.features.includes(value)}
            onSelect={s.toggleFeature}
          />
          <ListFilterColumn
            title={L.role}
            searchPlaceholder={L.searchRole}
            emptyText={L.emptyOption}
            options={roleOptions}
            isChecked={(value) => s.roleFilter.includes(value)}
            onSelect={s.toggleRole}
          />
        </>
      }
      hasPanelFilter={s.hasFilters}
      onClearPanelFilters={s.clearFilters}
      summaryItems={[
        ...chip(L.feature, s.features, featureLabel, s.clearFeatures),
        ...chip(L.role, s.roleFilter, usageRoleLabel, s.clearRoles),
      ]}
      onResetAll={s.resetAll}
      resetDisabled={!s.hasFilters && !s.rangeChanged}
    />
  );
}

function UsageContent() {
  // Gate trước khi gọi API (cờ + `assistant-usage:READ`). Backend phải re-check (`@RequiresPermission`).
  const canRead = useAssistantGate(ASSISTANT_PERMISSIONS.usageRead);
  const s = useUsageState(canRead);
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      {canRead ? (
        <>
          <UsageRangePicker s={s} />
          {s.rangeError === null && (
            <>
              <UsageToolbar s={s} />
              <UsageBody s={s} />
            </>
          )}
        </>
      ) : (
        <LoadErrorState inline error={null} kind="no-read" copy={USAGE_COPY} />
      )}
    </div>
  );
}

/**
 * Thống kê sử dụng trợ lý (contract §5.2): lượt dùng theo ngày, tính năng, vai trò. Cờ `ASSISTANT_UI` tắt → không render,
 * không lệnh mạng. Không quyết ai được xem (kế hoạch Q12): chỉ gate theo mã `assistant-usage:READ` do BE cấp.
 */
export function UsageView() {
  const flagOn = useAssistantUi();
  if (!flagOn) return null;
  // Backend phải re-check: endpoint có `@RequiresPermission` riêng, gate này chỉ là UX
  return (
    <PermissionBoundary permissions={[ASSISTANT_PERMISSIONS.usageRead]} variant="list">
      <UsageContent />
    </PermissionBoundary>
  );
}
