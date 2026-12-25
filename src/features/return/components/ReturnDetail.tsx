"use client";

import Link from "next/link";
import { cn } from "cn";
import { PackageOpen } from "lucide-react";

import { RETURN_LABELS } from "@/constants/labels-return";
import { RETURN_ROUTES, RMA_PERMISSIONS } from "@/constants/returns";

import { useAuthStore } from "@/lib/auth/auth-store";
import { useCan, usePermissionChecker } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { OBJECT_ACTION_CLASS } from "@/components/shared/ObjectActions";
import { Button } from "@/components/ui/button";

import {
  allowedReturnActions,
  canAddCustody,
  canAddReturnEvidence,
  canRecordCustodyChoice,
  returnApprovalWait,
} from "../lifecycle";
import { useReturn } from "../queries";
import { RETURN_COPY } from "./primitives";
import { RefundActions } from "./RefundActions";
import { ReturnActions } from "./ReturnActions";
import { ReturnCustodyCard } from "./ReturnCustodyCard";
import { ReturnCustodyChoiceCard } from "./ReturnCustodyChoiceCard";
import { ReturnEvidenceCard } from "./ReturnEvidenceCard";
import { ReturnGoodsActions } from "./ReturnGoodsActions";
import { ReturnHistoryCard } from "./ReturnHistoryCard";
import { ReturnLinesCard } from "./ReturnLinesCard";
import {
  hasReturnProgress,
  ReturnHeader,
  ReturnProfile,
  ReturnProgressCard,
} from "./ReturnSummary";

const L = RETURN_LABELS;

function ReturnDetailContent({ id }: { id: string }) {
  const canRead = useCan(RMA_PERMISSIONS.read);
  const can = usePermissionChecker();
  // Bốn mắt (audit r2 L15): người mở thay khách / người đề xuất hoàn tiền không thấy nút duyệt của chính mình
  const userId = useAuthStore((state) => state.user?.userId ?? null);
  const query = useReturn(id, { enabled: canRead });
  useBreadcrumbLabel(id, query.data?.rmaNumber);
  const back = { href: RETURN_ROUTES.list };
  if (!canRead)
    return <LoadErrorState error={null} kind="no-read" copy={RETURN_COPY} back={back} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={RETURN_COPY}
        back={back}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  const ret = query.data;
  // UI-only — Backend phải re-check (sales-rmas / sales-rma-resolutions / procurement-goods-receipts)
  const actions = allowedReturnActions(ret, can, userId);

  const wait = returnApprovalWait(ret, userId);
  const progress = hasReturnProgress(ret);

  return (
    <div className="surface-soft surface-compact">
      <ReturnHeader
        ret={ret}
        actions={
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {/* Việc phụ (viền) trước, việc kế tiếp của yêu cầu (nền đậm) ở ngoài cùng bên phải */}
            <ReturnActions ret={ret} actions={actions} />
            <ReturnGoodsActions ret={ret} actions={actions} />
            <RefundActions ret={ret} actions={actions} />
            {actions.includes("createReceipt") && (
              <Button asChild size="sm" className={OBJECT_ACTION_CLASS}>
                <Link href={RETURN_ROUTES.receipts.createFor(ret.id)}>
                  <PackageOpen className="size-3.5" /> {L.actions.createReceipt}
                </Link>
              </Button>
            )}
          </div>
        }
      />
      {wait && (
        <p role="status" className="text-ink-secondary mb-5 text-sm">
          {wait}
        </p>
      )}
      <ReturnProfile ret={ret} />
      <div
        className={cn("grid grid-cols-1 gap-4", progress && "xl:grid-cols-[minmax(0,1fr)_360px]")}
      >
        <div className="min-w-0 space-y-4">
          <ReturnLinesCard ret={ret} />
          <ReturnEvidenceCard ret={ret} canUpload={canAddReturnEvidence(ret, can)} />
          <ReturnCustodyChoiceCard ret={ret} canRecord={canRecordCustodyChoice(ret, can)} />
          <ReturnCustodyCard ret={ret} canAdd={canAddCustody(ret, can)} />
          <ReturnHistoryCard history={ret.history ?? []} />
        </div>
        {progress && <ReturnProgressCard ret={ret} />}
      </div>
    </div>
  );
}

/**
 * Chi tiết một yêu cầu trả hàng (docs 17 §4.10): dòng yêu cầu / duyệt / đã về / hoàn, ảnh bằng chứng, quyết định của
 * Sale, hàng về kho, hoàn tiền và lịch sử. Nút theo trạng thái + quyền (`allowedReturnActions`).
 */
export function ReturnDetail({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[RMA_PERMISSIONS.viewPage]}>
      <ReturnDetailContent id={id} />
    </PermissionBoundary>
  );
}
