"use client";

import { useState } from "react";
import { Film, Image as ImageIcon } from "lucide-react";

import { PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { ORDER_PROGRESS_LABELS as L } from "@/constants/labels-order-progress";
import { safeHttpUrl } from "@/lib/api/signed-url";
import { useCan } from "@/lib/auth";
import { openLink } from "@/lib/files/open-blob";
import { formatDate, formatDateTime } from "@/lib/format/date";

import { SignedFilePreview } from "@/components/backoffice/SignedFilePreview";
import { Fact, FactGrid } from "@/components/shared/DetailPanel";
import { SlideOverPanel } from "@/components/shared/SlideOverPanel";
import { Button } from "@/components/ui/button";

import { getSampleMediaLink } from "../api";
import { useSampleMediaLink } from "../queries";
import { productionStatusLabel } from "./columns";

import type { LatestSampleRound, ProgressRow, ProgressSampleMedia } from "../types";

const S = L.sample;
const CHIP =
  "border-border-default hover:bg-bg-muted text-ink-secondary inline-flex max-w-[16rem] items-center gap-1.5 rounded-[var(--r-sm)] border px-2 py-1 text-xs";

interface MediaRef {
  productionOrderId: string;
  roundId: string;
  media: ProgressSampleMedia;
}

/** Ảnh mẫu: link xem lấy khi ngăn mở (chỉ người có `production-orders:READ`), có trạng thái tải / lỗi / lấy lại. */
function SamplePhoto({ productionOrderId, roundId, media }: MediaRef) {
  const link = useSampleMediaLink({ productionOrderId, roundId, mediaId: media.id }, true);
  if (link.isError && !link.data)
    return (
      <div className="border-border-default text-ink-tertiary flex size-32 flex-col items-center justify-center gap-1.5 rounded-[var(--r-sm)] border p-2 text-center text-xs">
        <span role="alert">{S.mediaFailed}</span>
        <Button type="button" variant="link" size="xs" onClick={() => void link.refetch()}>
          {S.retry}
        </Button>
      </div>
    );
  if (!link.data)
    return (
      <div
        role="status"
        aria-label={S.mediaLoading(media.fileName)}
        className="bg-bg-muted size-32 animate-pulse rounded-[var(--r-sm)]"
      />
    );
  const safe = safeHttpUrl(link.data.url);
  return (
    <div className="space-y-1">
      <SignedFilePreview
        url={link.data.url}
        contentType={media.contentType}
        alt={media.fileName}
        size="thumb"
        onRefresh={() => void link.refetch()}
      />
      {safe && (
        <a
          href={safe}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-text block max-w-32 truncate text-xs hover:underline"
          aria-label={S.openPhoto(media.fileName)}
        >
          {media.fileName}
        </a>
      )}
    </div>
  );
}

/** Video mẫu: không tải trước — bấm mới xin link (vài phút) rồi mở tab mới. */
function SampleVideo({ productionOrderId, roundId, media }: MediaRef) {
  const [failed, setFailed] = useState(false);
  const open = async () => {
    setFailed(false);
    try {
      openLink((await getSampleMediaLink({ productionOrderId, roundId, mediaId: media.id })).url);
    } catch {
      setFailed(true);
    }
  };
  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => void open()}
        className={CHIP}
        aria-label={S.openVideo(media.fileName)}
      >
        <Film className="size-3.5" aria-hidden />
        <span className="truncate">{media.fileName}</span>
      </button>
      {failed && (
        <p role="alert" className="text-danger text-xs">
          {S.mediaFailed}
        </p>
      )}
    </div>
  );
}

function SampleMedia({
  productionOrderId,
  round,
}: {
  productionOrderId: string;
  round: LatestSampleRound;
}) {
  // UI-only: link xem cần `production-orders:READ` (BE `ProductionSampleRoundController.view` kiểm lại). Không có quyền
  // thì không xin link nào — chỉ hiện tên tệp để Sale trao đổi với khách.
  const canView = useCan(PRODUCTION_ORDER_PERMISSIONS.read);
  if (round.media.length === 0) return <p className="text-ink-tertiary text-xs">{S.mediaEmpty}</p>;
  if (!canView)
    return (
      <div className="space-y-2">
        <p className="text-ink-secondary text-xs">{S.mediaNoPermission}</p>
        <ul className="flex flex-wrap gap-2">
          {round.media.map((media) => (
            <li key={media.id} className={CHIP}>
              {media.video ? (
                <Film className="size-3.5" aria-hidden />
              ) : (
                <ImageIcon className="size-3.5" aria-hidden />
              )}
              <span className="truncate">{media.fileName}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <ul className="flex flex-wrap gap-3" aria-label={S.media}>
      {round.media.map((media) => (
        <li key={media.id}>
          {media.video ? (
            <SampleVideo productionOrderId={productionOrderId} roundId={round.id} media={media} />
          ) : (
            <SamplePhoto productionOrderId={productionOrderId} roundId={round.id} media={media} />
          )}
        </li>
      ))}
    </ul>
  );
}

/** Đơn sản xuất của đợt: trạng thái, ngày cần, ngày dự kiến, số thùng đã nhận (bảng chỉ có mã và trạng thái). */
function ProductionFacts({ po }: { po: NonNullable<ProgressRow["productionOrder"]> }) {
  const D = L.detail;
  return (
    <section className="space-y-2" aria-label={L.columns.production}>
      <h3 className="text-ink-primary text-sm font-semibold">
        {L.columns.production} <span className="font-mono font-medium">{po.code}</span>
      </h3>
      <FactGrid columns={2}>
        <Fact label={D.status}>{productionStatusLabel(po.status)}</Fact>
        <Fact label={D.received}>{D.receivedOf(po.receivedCartons, po.cartons)}</Fact>
        <Fact label={D.needBy}>{formatDate(po.needByDate)}</Fact>
        <Fact label={D.expected}>
          {po.expectedCompletionDate ? formatDate(po.expectedCompletionDate) : L.expectedUnknown}
        </Fact>
      </FactGrid>
    </section>
  );
}

/**
 * Ngăn chi tiết của một đợt: đơn sản xuất, rồi mẫu in (KE-HOACH §2.4: Sale không mất ảnh mẫu, ghi chú của khách, số vòng miễn phí): vòng mẫu
 * mới nhất do BE `GET /production-progress` gửi kèm dòng (`latestSampleRound`) — số vòng, kết quả, thời điểm, mẫu vật,
 * ghi chú của khách và ảnh / video. Không có gì của xưởng (QUYET-DINH B6).
 */
export function SampleRoundDrawer({ row, onClose }: { row: ProgressRow; onClose: () => void }) {
  const round = row.latestSampleRound;
  const productionOrderId = row.productionOrder?.id;
  return (
    <SlideOverPanel
      open
      onClose={onClose}
      size="xl"
      title={L.detail.title(row.orderNumber, row.batchSeq)}
    >
      <div className="flex flex-col gap-6">
        {row.productionOrder && <ProductionFacts po={row.productionOrder} />}
        {round && productionOrderId && (
          <>
            <h3 className="text-ink-primary text-sm font-semibold">{S.subtitle(round.roundNo)}</h3>
            <FactGrid columns={2}>
              <Fact label={S.state}>{L.sampleStates[round.state]}</Fact>
              <Fact label={S.openedAt}>{formatDateTime(round.openedAt)}</Fact>
              <Fact label={S.answeredAt}>
                {round.answeredAt ? formatDateTime(round.answeredAt) : S.notAnswered}
              </Fact>
              {round.physicalSampleSentOn && (
                <Fact label={S.physicalSentOn}>{formatDate(round.physicalSampleSentOn)}</Fact>
              )}
              {row.sampleRound && (
                <Fact label={L.columns.sample}>
                  {L.sampleCounted(row.sampleRound.countedRounds, row.sampleRound.freeRounds)}
                  {row.sampleRound.freeRoundsExceeded && ` · ${L.sampleExceeded}`}
                </Fact>
              )}
            </FactGrid>
            {round.answeredAt && (
              <section className="space-y-1" aria-label={S.customerNote}>
                <h3 className="text-ink-primary text-sm font-semibold">{S.customerNote}</h3>
                <p className="text-ink-secondary text-[0.8125rem] whitespace-pre-line">
                  {round.customerNote ?? S.noCustomerNote}
                </p>
              </section>
            )}
            <section className="space-y-2" aria-label={S.media}>
              <h3 className="text-ink-primary text-sm font-semibold">{S.media}</h3>
              <SampleMedia productionOrderId={productionOrderId} round={round} />
            </section>
          </>
        )}
      </div>
    </SlideOverPanel>
  );
}
