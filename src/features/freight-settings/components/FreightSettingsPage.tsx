"use client";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";
import { SETTINGS_LABELS } from "@/constants/labels-settings";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { OfflineNotice } from "@/components/shared/OfflineNotice";
import { QueryActivity } from "@/components/shared/QueryActivity";

import { allowedSettingActions } from "../lifecycle";
import { ConsolidationSettingCard } from "./ConsolidationSettingCard";
import { FREIGHT_SETTINGS_COPY } from "./copy";
import { ConsolidationChangesTable } from "./SettingChangesTable";

function FreightSettingsContent() {
  const can = usePermissionChecker();
  const actions = allowedSettingActions(can);
  const readSwitch = actions.includes("readSwitch");
  if (!readSwitch)
    return <LoadErrorState error={null} kind="no-read" copy={FREIGHT_SETTINGS_COPY} />;
  return (
    <div className="surface-soft surface-compact space-y-5">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <QueryActivity label={SETTINGS_LABELS.loading} />
      <OfflineNotice label={SETTINGS_LABELS.offline} />
      {readSwitch && <ConsolidationSettingCard canEdit={actions.includes("editSwitch")} />}
      {readSwitch && <ConsolidationChangesTable />}
    </div>
  );
}

/**
 * Tham số vận chuyển (QUYET-DINH VC-13): công tắc ghép đơn trên xe (Quản trị bật / tắt) với nhật ký của nó. Bảng giá
 * theo khoảng cách × m³ bỏ khỏi trang từ 18/12 — báo giá không còn phí vận chuyển (giá vốn đã gồm vận chuyển).
 */
export function FreightSettingsPage() {
  return (
    <PermissionBoundary permissions={[]}>
      <FreightSettingsContent />
    </PermissionBoundary>
  );
}
