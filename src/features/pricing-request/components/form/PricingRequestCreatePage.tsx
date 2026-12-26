"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { ADMIN_ROUTES, PRICING_REQUEST_PERMISSIONS } from "@/constants";
import { PRICING_REQUEST_LABELS as L } from "@/constants/labels-pricing-request";
import { PRICING_REQUEST_FORM_LABELS as F } from "@/constants/labels-pricing-request-form";
import { PRICING_REQUEST_LIMITS } from "@/constants/quote-costing";
import { useCan } from "@/lib/auth/components/Can";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { CustomerPicker } from "@/components/backoffice/CustomerPicker";
import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { toast } from "@/components/shared/Toast";

import { useDesiredBatchCount } from "../../customer-wish";
import { pricingErrorMessage, pricingFieldErrors } from "../../errors";
import { useCreatePricingRequest } from "../../mutations";
import { usePricingRequestPrefill } from "../../queries";
import { bodyFromForm, formFromDraft, requestLabel, withDesiredBatches } from "../../selectors";
import { typedCartons, withTypedCartons } from "../../typed-cartons";
import { PRICING_REQUEST_COPY } from "../copy";
import { PricingRequestForm } from "./PricingRequestForm";

import type { PricingRequestCreateSource } from "@/constants/routes";

const SOURCE_KEYS = [
  "quoteRequestId",
  "fromQuoteId",
  "fromOrderId",
  "customerId",
  "amendsOrderId",
] as const;

function CreateContent() {
  const router = useRouter();
  const params = useSearchParams();
  const source: PricingRequestCreateSource = Object.fromEntries(
    SOURCE_KEYS.flatMap((key) => (params.get(key) ? [[key, params.get(key)]] : [])),
  );
  const skus = params.getAll("skus");
  const [customerId, setCustomerId] = useState(source.customerId ?? "");
  const hasSource = SOURCE_KEYS.some((key) => key !== "customerId" && source[key]);
  const query = usePricingRequestPrefill(
    { ...source, customerId: customerId || undefined, ...(skus.length > 0 ? { skus } : {}) },
    hasSource || !!customerId,
  );
  const create = useCreatePricingRequest();
  // §10: the customer's own batch count is the hint and the starting figure (the prefill's is a fallback).
  const wish = useDesiredBatchCount(
    query.data?.sourceQuoteRequestId,
    query.data?.customerId,
    query.data?.projectId,
  );
  const [requestId] = useState(() => crypto.randomUUID());
  const back = { href: ADMIN_ROUTES.pricingRequests.list };
  if (query.isError)
    return <LoadErrorState error={query.error} copy={PRICING_REQUEST_COPY} back={back} />;
  if (!hasSource && !customerId)
    return (
      <div className="surface-soft surface-compact">
        <h1 className="sr-only">{F.createTitle}</h1>
        <DetailPanel title={F.general}>
          {/* Full width, as in the form that replaces this step once a customer is chosen */}
          <CustomerPicker idPrefix="pricing-customer" value="" onChange={setCustomerId} />
        </DetailPanel>
      </div>
    );
  const draft = query.data;
  if (!draft || wish.waiting) return <PageSkeleton variant="detail" />;
  // Without the field, a design request's prefill count is the customer's dates; a requote's is not a wish.
  const wishedBatches =
    wish.desired ??
    (draft.source === "QUOTE_REQUEST" && draft.batchCount > 1 ? draft.batchCount : null);
  const notes = [
    draft.customerNote ? `${F.customerNote}: ${draft.customerNote}` : null,
    ...draft.warnings.map((code) => F.warnings[code] ?? code),
  ].filter((note): note is string => !!note);
  return (
    <div className="surface-soft surface-compact">
      <PricingRequestForm
        key={draft.customerId}
        initial={withDesiredBatches(
          withTypedCartons(formFromDraft(draft), typedCartons(skus, params.getAll("cartons"))),
          wish.desired,
          PRICING_REQUEST_LIMITS.maxBatches,
        )}
        title={F.createTitle}
        submitLabel={F.submit}
        pending={create.isPending}
        error={create.isError ? pricingErrorMessage(create.error) : null}
        serverErrors={create.isError ? pricingFieldErrors(create.error) : undefined}
        wish={wishedBatches ? `${F.customerWish}: ${F.wishBatches(wishedBatches)}` : null}
        notes={notes}
        customerLocked={hasSource}
        onSubmit={(values) =>
          create.mutate(
            {
              ...bodyFromForm(values),
              requestId,
              source: draft.source,
              customerId: values.customerId,
              sourceQuoteRequestId: draft.sourceQuoteRequestId ?? null,
              requotedFromQuoteId: draft.requotedFromQuoteId ?? null,
              requotedFromOrderId: draft.requotedFromOrderId ?? null,
              amendsOrderId: draft.amendsOrderId ?? null,
            },
            {
              onSuccess: (request) => {
                toast.success(L.toasts.created(requestLabel(request)));
                router.push(ADMIN_ROUTES.pricingRequests.detail(request.id));
              },
            },
          )
        }
      />
    </div>
  );
}

/** "Chốt yêu cầu" / "Tạo yêu cầu xin giá": nguồn từ URL (`quoteRequestId`, `fromQuoteId`, `fromOrderId`, `customerId`). */
export function PricingRequestCreatePage() {
  const canCreate = useCan(PRICING_REQUEST_PERMISSIONS.create);
  return (
    <PermissionBoundary permissions={[PRICING_REQUEST_PERMISSIONS.viewPage]}>
      {canCreate ? (
        <CreateContent />
      ) : (
        <LoadErrorState
          error={null}
          kind="no-read"
          copy={PRICING_REQUEST_COPY}
          back={{ href: ADMIN_ROUTES.pricingRequests.list }}
        />
      )}
    </PermissionBoundary>
  );
}
