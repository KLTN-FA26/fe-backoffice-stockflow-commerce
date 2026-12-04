"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { UI_LABELS } from "@/constants";
import { CalendarClock } from "lucide-react";

import { isPlanNotCalculated, summarizePlan } from "@/features/load-planning/plan-selectors";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageTabs } from "@/components/shared/PageTabs";
import { Button } from "@/components/ui/button";

import { LayoutMetrics } from "../report/LayoutMetrics";

import { LoadingTab } from "./LoadingTab";
import { ReconciliationTab } from "./ReconciliationTab";

import type { PlanPreviewStarters } from "./usePlanPreview";

import type { LoadPlanActions } from "@/features/load-planning/lifecycle";
import type { PlanDetail } from "@/features/load-planning/plan-types";
import type { Layout } from "@/features/load-planning/types";

const L = UI_LABELS.loadPlan.detail;
const TABS = ["loading", "reconciliation"] as const;

/** Phần thân khi không soạn: số liệu, hai tab (xếp xe / đối chiếu; tab ở URL `?tab=`). */
export function PlanBody({
  plan,
  layouts,
  layoutsFailed,
  actions,
  onNotice,
  onAcknowledge,
  onCalculate,
  calculating = false,
  previewControls,
  previewing = false,
  onEditPlacements,
}: {
  plan: PlanDetail;
  layouts: readonly Layout[] | undefined;
  layoutsFailed: boolean;
  actions: LoadPlanActions;
  onNotice: (message: string | null) => void;
  onAcknowledge: () => void;
  /** Tính xếp xe ngay (bản nháp chưa có bố cục không có gì bị ghi đè). */
  onCalculate: () => void;
  calculating?: boolean;
  /** Bắt đầu tính xếp xe chưa lưu từ tab "Xếp xe" (tính lại xe, đưa lại vào xe, đổi loại xe / chế độ). */
  previewControls: PlanPreviewStarters;
  /** Đang xem kết quả chưa lưu: chỉ xem, không tab "Đối chiếu" (nó đọc kế hoạch đang lưu). */
  previewing?: boolean;
  /** Mở trình soạn xếp tay từ thanh công cụ xe. */
  onEditPlacements: () => void;
}) {
  const [urlTab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("loading"));
  const tab = previewing ? "loading" : urlTab;
  // Chưa tính lần nào: không có xe / kiện chưa xếp / đối chiếu để hiện (rule 12: tab không có dữ liệu thì ẩn) — chỉ một
  // ô trống mời tính xếp xe
  if (isPlanNotCalculated(plan))
    return (
      <EmptyState
        icon={<CalendarClock className="size-8" />}
        title={L.notCalculatedTitle(plan.shipments.length, plan.packageCount)}
        action={
          actions.calculate ? (
            <Button
              type="button"
              size="sm"
              className="bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse"
              disabled={calculating}
              onClick={onCalculate}
            >
              {calculating ? L.actions.calculating : L.actions.calculate}
            </Button>
          ) : undefined
        }
      />
    );
  return (
    <>
      {layouts && plan.vehicles.length > 0 && (
        <LayoutMetrics summary={summarizePlan(layouts, plan)} />
      )}
      {/* Một tab thì không cần thanh tab: kết quả chưa lưu không có "Đối chiếu" */}
      {!previewing && (
        <PageTabs
          tabs={[
            { value: "loading", label: L.tabs.loading, count: plan.vehicles.length },
            { value: "reconciliation", label: L.tabs.reconciliation },
          ]}
          value={tab}
          onChange={(next) => void setTab(next)}
          idPrefix="load-plan"
          ariaLabel={L.tabsAria}
        />
      )}
      <div id={`load-plan-panel-${tab}`} role="tabpanel" aria-labelledby={`load-plan-tab-${tab}`}>
        {tab === "loading" ? (
          <LoadingTab
            plan={plan}
            layouts={layouts}
            layoutsFailed={layoutsFailed}
            actions={actions}
            onNotice={onNotice}
            onAcknowledge={onAcknowledge}
            previewControls={previewControls}
            previewing={previewing}
            onEditPlacements={onEditPlacements}
          />
        ) : (
          <ReconciliationTab loadPlanId={plan.loadPlanId} />
        )}
      </div>
    </>
  );
}
