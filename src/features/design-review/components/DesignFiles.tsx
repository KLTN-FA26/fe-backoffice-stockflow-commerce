"use client";

import { useDesignArtifacts } from "@/features/design-review/queries";
import { currentSubmission } from "@/features/design-review/selectors";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { Skeleton } from "@/components/shared/Skeleton";

import { DESIGN_DETAIL_COPY } from "./copy";
import { SubmittedFiles } from "./detail/SubmittedFiles";

/** Bộ file của một bản thiết kế, cho màn khác đặt vào (trang SKU khách, docs 01 §4.8): chỉ xem và tải. */
export function DesignFiles({ designId, title }: { designId: string; title: string }) {
  const artifacts = useDesignArtifacts(designId);
  if (artifacts.isPending) return <Skeleton className="h-40 w-full" />;
  if (artifacts.isError)
    return (
      <LoadErrorState
        error={artifacts.error}
        copy={{ ...DESIGN_DETAIL_COPY, pageTitle: title }}
        onRetry={() => void artifacts.refetch()}
      />
    );
  return (
    <SubmittedFiles
      designId={designId}
      submission={currentSubmission(artifacts.data)}
      title={title}
    />
  );
}
