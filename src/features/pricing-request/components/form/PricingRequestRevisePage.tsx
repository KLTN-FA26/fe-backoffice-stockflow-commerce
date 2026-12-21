"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import {
  PRICING_REQUEST_DETAIL_LABELS as D,
  PRICING_REQUEST_LABELS as L,
} from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { toast } from "@/components/shared/Toast";

import { pricingErrorMessage, pricingFieldErrors } from "../../errors";
import { pricingRequestActions } from "../../lifecycle";
import { useRevisePricingRequest } from "../../mutations";
import { usePricingRequest } from "../../queries";
import { bodyFromForm, formFromRequest, requestLabel } from "../../selectors";
import { PRICING_REQUEST_COPY } from "../copy";
import { PricingRequestForm } from "./PricingRequestForm";

function ReviseContent({ id }: { id: string }) {
  const router = useRouter();
  const can = usePermissionChecker();
  const query = usePricingRequest(id, { enabled: can(PRICING_REQUEST_PERMISSIONS.read) });
  const revise = useRevisePricingRequest();
  const [requestId] = useState(() => crypto.randomUUID());
  // The breadcrumb names the request (YCG-…), not its id, as on the detail page.
  useBreadcrumbLabel(id, query.data ? requestLabel(query.data) : undefined);
  const back = { href: ADMIN_ROUTES.pricingRequests.detail(id) };
  if (query.isError)
    return <LoadErrorState error={query.error} copy={PRICING_REQUEST_COPY} back={back} />;
  const request = query.data;
  if (!request) return <PageSkeleton variant="detail" />;
  if (!pricingRequestActions(request, can).includes("REVISE"))
    return <LoadErrorState error={null} kind="no-read" copy={PRICING_REQUEST_COPY} back={back} />;
  return (
    <div className="surface-soft surface-compact">
      <PricingRequestForm
        initial={formFromRequest(request)}
        title={`${F.reviseTitle} ${requestLabel(request)}`}
        submitLabel={F.submitRevision}
        pending={revise.isPending}
        error={revise.isError ? pricingErrorMessage(revise.error) : null}
        serverErrors={revise.isError ? pricingFieldErrors(revise.error) : undefined}
        customerLocked
        returnedNote={
          request.returned ? D.returned(request.returned.by.name, request.returned.reason) : null
        }
        onSubmit={(values) =>
          revise.mutate(
            {
              id,
              body: {
                ...bodyFromForm(values),
                requestId,
                version: request.version,
                revisionReason: (values.revisionReason ?? "").trim(),
              },
            },
            {
              onSuccess: (next) => {
                toast.success(L.toasts.revised(requestLabel(next)));
                router.push(ADMIN_ROUTES.pricingRequests.detail(next.id));
              },
            },
          )
        }
      />
    </div>
  );
}

/** "Gửi lại bản sửa" (HOP-DONG-API §2.6): bản mới thay bản cũ; Điều phối và Kế toán làm lại từ bản mới. */
export function PricingRequestRevisePage({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[PRICING_REQUEST_PERMISSIONS.viewPage]}>
      <ReviseContent id={id} />
    </PermissionBoundary>
  );
}
