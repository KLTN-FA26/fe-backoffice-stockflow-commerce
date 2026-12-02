"use client";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";

import { allowedSettingActions } from "../lifecycle";
import { ConsolidationSettingCard } from "./ConsolidationSettingCard";
import { FREIGHT_SETTINGS_COPY } from "./copy";
import { ConsolidationChangesTable } from "./SettingChangesTable";

function FreightSettingsContent() {
  const can = usePermissionChecker();
  const actions = allowedSettingActions(can);
  if (!actions.includes("readSwitch"))
    return <LoadErrorState error={null} kind="no-read" copy={FREIGHT_SETTINGS_COPY} />;
  return (
    <div className="surface-soft surface-compact space-y-5">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <ConsolidationSettingCard canEdit={actions.includes("editSwitch")} />
      <ConsolidationChangesTable />
    </div>
  );
}

/**
 * Tham số vận chuyển (QUYET-DINH VC-13): công tắc ghép đơn trên xe — Quản trị bật / tắt — kèm nhật ký thay đổi. BE #569 bỏ
 * % dự phòng và ngưỡng duyệt vượt ngân sách. Trang mở với người giữ quyền đọc công tắc (cùng luật với mục menu).
 */
export function FreightSettingsPage() {
  return (
    <PermissionBoundary permissions={[]}>
      <FreightSettingsContent />
    </PermissionBoundary>
  );
}
