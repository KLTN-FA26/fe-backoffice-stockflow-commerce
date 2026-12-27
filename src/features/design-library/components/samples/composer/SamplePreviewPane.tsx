"use client";

import { useState } from "react";
import { useIsClient } from "usehooks-ts";

import { LIBRARY_SAMPLE_LABELS as S, SAMPLE_FAMILIES } from "@/constants";

import { useSampleDrawings } from "@/features/design-library/queries";
import { keptKeys, previewOf } from "@/features/design-library/sample/preview";
import { isDrawable } from "@/features/design-library/sample/problems";
import { sampleBodyOf } from "@/features/design-library/sample/sample-body";
import { piecesUsed } from "@/features/design-library/sample/sample-doc";

import { DetailPanel } from "@/components/shared/DetailPanel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

import { SamplePictures } from "./SamplePictures";
import { useSamplePreview } from "./useSamplePreview";

import type { ComposerState } from "./useSampleComposer";

function LivePreview({ composer, storefront }: { composer: ComposerState; storefront: string }) {
  const { doc, problems } = composer;
  const [oneInk, setOneInk] = useState(false);
  const { byKey, isReady } = useSampleDrawings(keptKeys(piecesUsed(doc)));
  const canDraw = isDrawable(problems);
  const { name: _name, ...drawn } = sampleBodyOf(doc);
  const preview = useSamplePreview(
    storefront,
    JSON.stringify([drawn, oneInk, isReady]),
    canDraw && isReady ? previewOf(doc, byKey, oneInk) : null,
  );
  const { frame, src, attempt, link, isDrawing, isFailed, pictureOf, retry } = preview;
  const note = !canDraw
    ? S.previewIncomplete
    : link === "lost"
      ? S.previewLost
      : isFailed
        ? S.previewFailed
        : isDrawing
          ? S.previewDrawing
          : null;
  return (
    <div className="space-y-3">
      <SamplePictures
        families={SAMPLE_FAMILIES}
        pictureOf={canDraw ? pictureOf : () => undefined}
        isStale={isDrawing}
      />
      <div className="text-ink-secondary min-h-5 text-xs" aria-live="polite">
        {note}{" "}
        {canDraw && (link === "lost" || isFailed) && (
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={retry}>
            {S.previewRetry}
          </Button>
        )}
      </div>
      <label className="text-ink-primary flex w-fit cursor-pointer items-center gap-2 text-sm">
        <Checkbox checked={oneInk} onCheckedChange={(checked) => setOneInk(checked === true)} />
        {S.previewOneInk}
      </label>
      {/* Khuất hẳn nhưng không `display: none`: trình duyệt ngừng vẽ trong khung bị ẩn kiểu đó */}
      <iframe
        key={attempt}
        ref={frame}
        src={src}
        title={S.previewFrame}
        aria-hidden
        tabIndex={-1}
        className="pointer-events-none fixed -left-full size-px border-0 opacity-0"
      />
    </div>
  );
}

/** Mẫu trên bốn loại sản phẩm, do trang khách vẽ. Không có trang khách thì chỉ thiếu hình, mẫu vẫn lưu được. */
export function SamplePreviewPane({
  composer,
  storefront,
}: {
  composer: ComposerState;
  storefront: string | null;
}) {
  // Khung chỉ được dựng ở trình duyệt: dựng sẵn trong HTML thì nó báo sẵn sàng trước khi có ai nghe
  const isClient = useIsClient();
  return (
    <DetailPanel title={S.preview} description={S.previewHint}>
      {storefront === null ? (
        <p className="text-ink-secondary text-sm">{S.previewOff}</p>
      ) : (
        isClient && <LivePreview composer={composer} storefront={storefront} />
      )}
    </DetailPanel>
  );
}
