"use client";

import { parseAsString, useQueryState } from "nuqs";

import { REQUEST_PROFILE_LABELS as L } from "@/constants/labels-request-profile";
import {
  ADMIN_ROUTES,
  DESIGN_PERMISSIONS,
  DESIGN_QUOTE_REQUEST_PERMISSIONS,
  QUOTE_PERMISSIONS,
} from "@/constants";

import { useCan } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { formatDate } from "@/lib/format/date";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { ProjectConversationAction } from "@/components/backoffice/ProjectConversationAction";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { ObjectHeader } from "@/components/shared/ObjectPage";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { useCloseProjectQuoteRequest } from "../../mutations";
import { useProjectQuoteRequest } from "../../queries";
import { QUOTE_REQUEST_COPY } from "../copy";
import { QuoteRequestActions } from "../QuoteRequestActions";
import { RequestStatus } from "../RequestStatus";
import { ProjectLineCard } from "./ProjectLineCard";
import { QuoteRequestProgressSteps } from "./QuoteRequestProgressSteps";
import { RequestProfile } from "./RequestProfile";

import type { ProjectQuoteRequest } from "../../types";
const BACK = { href: ADMIN_ROUTES.designProjectQuoteRequests.list, label: "Về hộp yêu cầu dự án" };

/**
 * Tiến độ yêu cầu: khách gửi → duyệt đủ thiết kế → lập báo giá. Bước đang ở là việc phải làm tiếp; đã lập báo giá thì
 * qua hết. Đóng không báo giá dừng ở bước hiện tại.
 */
function DetailBody({ request }: { request: ProjectQuoteRequest }) {
  const close = useCloseProjectQuoteRequest();
  const canOpenDesign = useCan(DESIGN_PERMISSIONS.viewPage);
  // Tiến độ bảy bước cần `sales-quotes:READ` (BE QuoteRequestProgressController) — Backend phải re-check.
  const canReadProgress = useCan(QUOTE_PERMISSIONS.read);

  return (
    // Object page ERP (backoffice-erp-ui B10–B12), cùng mẫu trang sản phẩm: header → khung hồ sơ → dữ liệu chính.
    <div className="surface-soft surface-compact">
      {/* BE không có mã yêu cầu người đọc được: thay UUID bằng ngày khách gửi (bo-05). "Lập báo giá" là nút chính của
          header khi lập được (bước hiện tại), các việc khác trong "⋯". */}
      <ObjectHeader
        name={request.projectName}
        code={formatDate(request.requestedAt)}
        codeLabel={L.requestedDate}
        status={<RequestStatus row={request} />}
        actions={
          <>
            <ProjectConversationAction
              customerId={request.customerId}
              projectId={request.projectId}
            />
            <QuoteRequestActions row={request} close={close} placement="header" />
          </>
        }
      />
      <RequestProfile
        request={request}
        lifecycle={
          canReadProgress ? <QuoteRequestProgressSteps requestId={request.id} /> : undefined
        }
      />

      {/* Dữ liệu chính hiện thẳng (B12): từng thiết kế con kèm ảnh xem trước. */}
      <DetailPanel
        title={L.designs}
        count={request.lines.length}
        description="Ảnh xem trước, trạng thái duyệt, SKU riêng và số thùng của từng thiết kế."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {request.lines.map((line) => (
            <ProjectLineCard key={line.designId} line={line} canOpenDesign={canOpenDesign} />
          ))}
        </div>
      </DetailPanel>
    </div>
  );
}

function DetailContent({ requestId }: { requestId: string }) {
  const [customerId] = useQueryState("customer", parseAsString.withDefault(""));
  const query = useProjectQuoteRequest(customerId, requestId);
  useBreadcrumbLabel(requestId, query.data?.projectName);

  if (!customerId)
    return <LoadErrorState error={null} kind="not-found" copy={QUOTE_REQUEST_COPY} back={BACK} />;
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={QUOTE_REQUEST_COPY}
        back={BACK}
        onRetry={() => void query.refetch()}
      />
    );
  if (query.isPending) return <PageSkeleton variant="detail" />;
  if (!query.data)
    return <LoadErrorState error={null} kind="not-found" copy={QUOTE_REQUEST_COPY} back={BACK} />;
  return <DetailBody request={query.data} />;
}

/**
 * Trang chi tiết một yêu cầu báo giá dự án (BE `design-quote-requests:READ`): thông tin yêu cầu + từng thiết kế con kèm
 * ảnh xem trước. BE không có GET theo id → URL mang `?customer=` để tải yêu cầu của khách rồi tìm theo id.
 */
export function ProjectQuoteRequestDetail({ requestId }: { requestId: string }) {
  return (
    <PermissionBoundary permissions={[DESIGN_QUOTE_REQUEST_PERMISSIONS.read]}>
      <DetailContent requestId={requestId} />
    </PermissionBoundary>
  );
}
