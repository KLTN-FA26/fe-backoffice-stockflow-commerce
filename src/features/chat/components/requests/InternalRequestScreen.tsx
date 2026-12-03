"use client";

import Link from "next/link";

import { ADMIN_ROUTES, CHAT_INTERNAL_REQUEST_PERMISSIONS } from "@/constants";
import { CHAT_INTERNAL_REQUEST_LABELS as L } from "@/constants/labels-chat-actions";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";
import { useBreadcrumbLabel } from "@/lib/store/use-breadcrumb-labels";
import { Notice } from "@/components/shared/Notice";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { Button } from "@/components/ui/button";

import { chatErrorMessage, isConversationGone } from "../../mutations";
import { useInternalRequest } from "../../queries-workspace";

import { RequestView } from "./RequestView";

function RequestContent({ id }: { id: string }) {
  const query = useInternalRequest(id, true);
  useBreadcrumbLabel(id, query.data?.customerCode ?? undefined);
  if (query.isPending) return <PageSkeleton variant="detail" />;
  if (query.isError)
    return isConversationGone(query.error) ? (
      <Notice tone="warning">
        {L.notFound}{" "}
        <Link
          href={ADMIN_ROUTES.chat.requests.list}
          className="text-accent-text font-medium hover:underline"
        >
          {L.backToList}
        </Link>
      </Notice>
    ) : (
      <Notice tone="danger">
        {chatErrorMessage(query.error)}{" "}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {L.retry}
        </Button>
      </Notice>
    );
  return <RequestView request={query.data} />;
}

/**
 * D4 `/admin/chat/requests/{id}`: the question only — who asked, the customer (code and name), the linked document
 * (permission-gated) and the answer form. Never the conversation (16 BR-16); "Mở hội thoại" only for a reader of it.
 */
export function InternalRequestScreen({ id }: { id: string }) {
  return (
    <PermissionBoundary permissions={[CHAT_INTERNAL_REQUEST_PERMISSIONS.viewPage]}>
      <div className="surface-soft surface-compact">
        <h1 className="sr-only">{L.detailTitle}</h1>
        <RequestContent id={id} />
      </div>
    </PermissionBoundary>
  );
}
