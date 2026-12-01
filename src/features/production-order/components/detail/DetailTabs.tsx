"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { GOODS_RECEIPT_PERMISSIONS, PRODUCTION_LABELS } from "@/constants";
import { usePermissionChecker } from "@/lib/auth";

import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { SampleRoundsCard } from "../sample/SampleRoundsCard";
import { DispatchCard } from "./DispatchCard";
import { HistoryCard } from "./HistoryCard";
import { ReceiptsTable } from "./ReceiptsTable";

import type { ProductionOrder, ProductionOrderDispatch } from "@/features/production-order/types";

const T = PRODUCTION_LABELS.detail.tabs;
const TABS = ["samples", "dispatch", "receipts", "history"] as const;
type Tab = (typeof TABS)[number];
const ID_PREFIX = "production-order-detail";

/**
 * Nhóm ít dùng của chi tiết Đơn sản xuất trong tab (backoffice-erp-ui B12): vòng mẫu in (chỉ khi đơn cần duyệt mẫu —
 * đứng đầu vì là việc Điều phối sản xuất làm tiếp), gửi đơn vị (khi đã gửi), phiếu nhập (khi đọc được phiếu), lịch sử.
 * Tab không có dữ liệu / không có quyền thì ẩn; tab đang chọn trên URL (`?tab=`).
 */
export function DetailTabs({
  order,
  me,
  dispatch,
  canResend,
}: {
  order: ProductionOrder;
  me: string | null | undefined;
  dispatch: ProductionOrderDispatch | undefined;
  canResend: boolean;
}) {
  const can = usePermissionChecker();
  const [param, setParam] = useQueryState("tab", parseAsStringLiteral(TABS));
  const shown: Record<Tab, boolean> = {
    samples: order.sampleApprovalRequired,
    dispatch: Boolean(dispatch),
    receipts: can(GOODS_RECEIPT_PERMISSIONS.read),
    history: true,
  };
  const tabs = TABS.filter((tab) => shown[tab]).map((value) => ({ value, label: T[value] }));
  const tab: Tab = param && shown[param] ? param : (tabs[0]?.value ?? "history");

  return (
    <div>
      <PageTabs
        tabs={tabs}
        value={tab}
        onChange={(next) => void setParam(next)}
        idPrefix={ID_PREFIX}
        ariaLabel={T.label}
      />
      <PageTabPanel idPrefix={ID_PREFIX} value={tab}>
        <div className="pt-4">
          {tab === "samples" && <SampleRoundsCard order={order} />}
          {tab === "dispatch" && dispatch && (
            <DispatchCard order={order} dispatch={dispatch} canResend={canResend} />
          )}
          {tab === "receipts" && <ReceiptsTable orderId={order.id} />}
          {tab === "history" && <HistoryCard history={order.history ?? []} me={me} />}
        </div>
      </PageTabPanel>
    </div>
  );
}
