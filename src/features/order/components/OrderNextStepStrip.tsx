"use client";

import {
  ORDER_NEXT_STEP_STRIP_LABELS as L,
  ORDER_NEXT_STEP_ACTORS,
  ORDER_STATUSES,
  UI_LABELS,
} from "@/constants";

import { NextStepNotice } from "@/components/shared/NextStepNotice";
import { Button } from "@/components/ui/button";

import { useContractAmendment } from "../contract-amendment";
import { opensSection } from "../detail-tabs";
import { orderNextStep } from "../next-step";
import { contractTermsNeedApproval } from "../sales-contract-esign-rules";
import { OrderNextStepAction } from "./OrderNextStepAction";
import { StepLink, waitingRows } from "./order-waiting-rows";

import type { OrderEstimateSlot } from "../estimate-slot";
import type { Contract4Step } from "../next-step";
import type { SalesContract } from "../sales-contract-schemas";
import type { Order } from "../types";
import type { OrderWaiting } from "../use-order-waiting";
import type { NextStepRow } from "@/components/shared/NextStepNotice";
import type { PermissionCode } from "@/lib/auth";

const [DRAFT_ORDER_STATUS] = ORDER_STATUSES;
const W = L.waiting;

interface OrderNextStepStripProps {
  order: Order;
  can: (code: PermissionCode) => boolean;
  /** Lệnh "Xuất kho" có trong thao tác được phép của đơn (`allowedOrderActions`). */
  canRelease: boolean;
  estimateSlot?: OrderEstimateSlot;
  /** Hợp đồng của đơn (cùng query với khối Hợp đồng) — đơn nháp đã có hợp đồng nháp thì bước là gửi, không phải lập. */
  contract?:
    | (Omit<Contract4Step, "termsReview"> &
        Partial<
          Pick<
            SalesContract,
            | "contentMismatches"
            | "contentStaleSince"
            | "nonStandardTerms"
            | "openSupplement"
            | "specialTerms"
            | "termsReview"
          >
        >)
    | null;
  contractLoading?: boolean;
  /** The contract could not be read: its section says so and offers another try. */
  contractFailed?: boolean;
  /** The step is the header's own button ("Lập hợp đồng") for this viewer: not said a second time under it. */
  stepInHeader?: boolean;
  /** Việc chờ quyết ở các tab dưới (`useOrderWaiting`). */
  waiting?: OrderWaiting;
}

/**
 * Dải "Việc tiếp theo" DUY NHẤT dưới đầu trang đơn (L3, GIAO-DIEN §4.2): ai làm bước kế tiếp + nút của bước đó cho người
 * làm được (Sale "Chọn kho xuất", Điều phối "Lập đơn sản xuất", Kho "Xuất kho đợt N"). Người khác thấy đang chờ ai; Quản
 * lý kho thấy lý do thay cho nút khi chưa tới bước của kho (L2). Yêu cầu huỷ, ca giao thất bại và thẻ giao thiếu đang chờ
 * quyết mỗi việc một dòng dẫn xuống khối của nó; yêu cầu huỷ đứng đầu vì có thể bỏ cả bước chính. Không có việc → không vẽ.
 */
export function OrderNextStepStrip({
  order,
  can,
  canRelease,
  estimateSlot,
  contract,
  contractLoading = false,
  contractFailed = false,
  stepInHeader = false,
  waiting,
}: OrderNextStepStripProps) {
  // Flow audit 2026-12-03 §6.4: báo giá bổ sung mở / hợp đồng lệch đơn đã sửa → bước không phải "gửi hợp đồng".
  const amendment = useContractAmendment(order, contract);
  const step = orderNextStep(
    order,
    can,
    canRelease,
    contract && {
      ...contract,
      termsNeedApproval: contractTermsNeedApproval(contract),
      amendment: {
        supplementNumber: amendment.supplement?.quoteNumber ?? null,
        stale: amendment.mismatches.length > 0,
      },
    },
  );
  if (order.status === DRAFT_ORDER_STATUS && contractLoading) return null;
  // A link to the contract leads somewhere only once there is one on the page, or its error with "Thử lại"
  const contractOnPage = contractFailed || (!!contract && contract.status !== "CANCELLED");
  const leads = (href: `#${string}`) =>
    opensSection(href, order, can) && (href !== L.contract.anchor || contractOnPage);
  const main: NextStepRow | null =
    step && !stepInHeader
      ? {
          key: "main",
          actor: ORDER_NEXT_STEP_ACTORS[step.actor],
          text:
            step.action?.kind === "anchor" && leads(step.action.href) ? (
              <StepLink href={step.action.href}>{step.text}</StepLink>
            ) : (
              step.text
            ),
          action:
            step.action && step.action.kind !== "anchor" ? (
              <OrderNextStepAction
                action={step.action}
                order={order}
                can={can}
                estimateSlot={estimateSlot}
              />
            ) : undefined,
        }
      : null;
  const rows = waiting && waitingRows(waiting);
  const steps = [
    rows?.cancellationRequests,
    main,
    rows?.deliveryFailures,
    rows?.shortfalls,
    waiting?.retry && {
      key: "unread",
      text: W.unread,
      action: (
        <Button size="sm" variant="outline" onClick={waiting.retry}>
          {UI_LABELS.common.retry}
        </Button>
      ),
    },
  ].filter((row): row is NextStepRow => !!row);
  return <NextStepNotice title={L.title} steps={steps} />;
}
