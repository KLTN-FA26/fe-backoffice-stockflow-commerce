"use client";

import { FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";
import { PRICING_LABELS } from "@/constants/labels-pricing-settings";

import { usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { OfflineNotice } from "@/components/shared/OfflineNotice";
import { QueryActivity } from "@/components/shared/QueryActivity";

import { allowedSettingActions } from "../lifecycle";
import { ConsolidationSettingCard } from "./ConsolidationSettingCard";
import { FREIGHT_SETTINGS_COPY } from "./copy";
import { DistanceEstimatePanel } from "./DistanceEstimatePanel";
import { DistancePolicyPanel } from "./DistancePolicyPanel";
import { DistanceVersions } from "./DistanceVersions";
import { OriginsPanel } from "./OriginsPanel";
import { ConsolidationChangesTable } from "./SettingChangesTable";

function FreightSettingsContent() {
  const can = usePermissionChecker();
  const actions = allowedSettingActions(can);
  const readBudget = actions.includes("readBudget");
  const readSwitch = actions.includes("readSwitch");
  if (!readBudget && !readSwitch)
    return <LoadErrorState error={null} kind="no-read" copy={FREIGHT_SETTINGS_COPY} />;
  return (
    <div className="surface-soft surface-compact space-y-5">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <QueryActivity label={PRICING_LABELS.loading} />
      <OfflineNotice label={PRICING_LABELS.offline} />
      {readBudget && <DistancePolicyPanel canEdit={actions.includes("editBudget")} />}
      {readBudget && <DistanceVersions />}
      {readBudget && <DistanceEstimatePanel />}
      {readBudget && <OriginsPanel canEdit={actions.includes("editBudget")} />}
      {readSwitch && <ConsolidationSettingCard canEdit={actions.includes("editSwitch")} />}
      {readSwitch && <ConsolidationChangesTable />}
    </div>
  );
}

/**
 * Tham số vận chuyển (QUYET-DINH VC-13, VC-14): bảng giá theo khoảng cách × m³, các phiên bản, thử tính và điểm xuất —
 * Quản lý kinh doanh sửa, Sale chỉ xem — rồi công tắc ghép đơn trên xe (Quản trị bật / tắt) với nhật ký của nó. Ô "% dự
 * phòng" và nhật ký của nó đã bỏ cùng ngân sách xe (quyết định chủ dự án 05/12). Mỗi khối chỉ hiện với người
 * giữ quyền đọc của nó; trang mở khi giữ ít nhất một (cùng luật với mục menu).
 */
export function FreightSettingsPage() {
  return (
    <PermissionBoundary permissions={[]}>
      <FreightSettingsContent />
    </PermissionBoundary>
  );
}
