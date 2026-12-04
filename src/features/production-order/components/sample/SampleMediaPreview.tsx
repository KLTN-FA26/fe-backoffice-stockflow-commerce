"use client";

import { useQuery } from "@tanstack/react-query";

import { PRODUCTION_LABELS } from "@/constants";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getSampleMediaLink } from "@/features/production-order/sample-api";
import { sampleRoundKeys } from "@/features/production-order/sample-hooks";

import { SignedFilePreview } from "@/components/backoffice/SignedFilePreview";
import { Button } from "@/components/ui/button";

import type { SampleRound } from "@/features/production-order/sample-schemas";

const S = PRODUCTION_LABELS.sample;
interface Props {
  orderId: string;
  roundId: string;
  media: SampleRound["media"][number];
  full?: boolean;
  onOpen?: () => void;
}

/** Links stay in volatile query cache only. Refresh on media error or each gallery opening. */
export function SampleMediaPreview({ orderId, roundId, media, full, onOpen }: Props) {
  const query = useQuery({
    queryKey: sampleRoundKeys.mediaLink(orderId, roundId, media.id),
    queryFn: () => getSampleMediaLink(orderId, roundId, media.id),
    ...QUERY_TIMES.detail,
    refetchOnMount: "always",
  });
  if (query.isError && !query.data)
    return (
      <div role="alert" className="text-danger text-xs">
        {S.viewFailed}
        <Button type="button" variant="link" size="sm" onClick={() => void query.refetch()}>
          {S.view}
        </Button>
      </div>
    );
  if (!query.data)
    return (
      <p role="status" className="text-ink-tertiary text-xs">
        {S.mediaLoading}
      </p>
    );
  return (
    <SignedFilePreview
      url={query.data}
      contentType={media.contentType}
      alt={media.fileName}
      size={full ? "full" : "thumb"}
      onRefresh={() => void query.refetch()}
      onOpen={onOpen}
    />
  );
}
