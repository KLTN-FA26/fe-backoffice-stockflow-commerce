"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import {
  GOODS_RECEIPT_PERMISSIONS,
  PRODUCTION_DISPATCH_PERMISSIONS,
  PRODUCTION_LABELS,
} from "@/constants";
import { usePermissionChecker } from "@/lib/auth";

import { useWriteOffs } from "@/features/production-order/queries";
import { productionOrderTotals } from "@/features/production-order/selectors";

import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { SampleRoundsCard } from "../sample/SampleRoundsCard";
import { HistoryCard } from "./HistoryCard";
import { ReceiptsTable } from "./ReceiptsTable";
import { SlipCard } from "./SlipCard";
import { WriteOffsCard } from "./WriteOffsCard";

import type { ProductionOrder } from "@/features/production-order/types";

const T = PRODUCTION_LABELS.detail.tabs;
const TABS = ["samples", "slip", "receipts", "writeOffs", "history"] as const;
type Tab = (typeof TABS)[number];
const ID_PREFIX = "production-order-detail";

/**
 * Nhóm ít dùng của chi tiết Đơn sản xuất trong tab (backoffice-erp-ui B12): vòng mẫu in (chỉ khi đơn cần duyệt mẫu —
 * đứng đầu vì là việc Điều phối sản xuất làm tiếp), phiếu sản xuất (khi đã gửi, `production-dispatch:READ`), phiếu nhập
 * (khi đọc được phiếu), thùng hỏng (khi có), lịch sử. Tab không có dữ liệu / không có quyền thì ẩn; tab đang chọn trên URL (`?tab=`).
 */
export function DetailTabs({
  order,
  me,
}: {
  order: ProductionOrder;
  me: string | null | undefined;
}) {
  const can = usePermissionChecker();
  const [param, setParam] = useQueryState("tab", parseAsStringLiteral(TABS));
  // Thùng của đơn chỉ bị ghi hỏng sau khi đã nhập kho (docs 17 §4.13)
  const writeOffs = useWriteOffs(order.id, productionOrderTotals(order).receivedCartons > 0);
  const shown: Record<Tab, boolean> = {
    samples: order.sampleApprovalRequired,
    // Chỉ khi gửi mới có phiếu (BE ghi `sentAt`); đơn huỷ từ nháp không có
    slip: Boolean(order.sentAt) && can(PRODUCTION_DISPATCH_PERMISSIONS.read),
    receipts: can(GOODS_RECEIPT_PERMISSIONS.read),
    writeOffs: writeOffs.isError || !!writeOffs.data?.length,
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
          {tab === "slip" && <SlipCard orderId={order.id} />}
          {tab === "receipts" && <ReceiptsTable orderId={order.id} />}
          {tab === "writeOffs" &&
            (writeOffs.data ? (
              <WriteOffsCard order={order} rows={writeOffs.data} />
            ) : (
              <p className="text-ink-tertiary py-2 text-sm">
                {PRODUCTION_LABELS.writeOff.loadFailed}
              </p>
            ))}
          {tab === "history" && <HistoryCard history={order.history ?? []} me={me} />}
        </div>
      </PageTabPanel>
    </div>
  );
}
