"use client";

import { useState } from "react";

import { PRODUCTION_LABELS } from "@/constants";

import { FormDialog } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";

import { SampleMediaPreview } from "./SampleMediaPreview";

import type { SampleMedia, SampleRound } from "@/features/production-order/sample-schemas";

const S = PRODUCTION_LABELS.sample;
interface Props {
  orderId: string;
  round: SampleRound;
  /** Tệp hiện (D137: ảnh của một SKU, hoặc ảnh chung); mặc định mọi tệp của vòng. */
  media?: readonly SampleMedia[];
  /** Tên truy cập của danh sách; mặc định "Ảnh / video Vòng N". */
  label?: string;
}

/** Media controls are outside the open-gallery button, so video/retry clicks never trigger a nested button. */
export function SampleMediaGallery({ orderId, round, media: shown = round.media, label }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const media = selected === null ? undefined : shown[selected];
  return (
    <>
      <ul
        className="mt-2 flex flex-wrap gap-2"
        aria-label={label ?? `${S.media} ${S.round(round.roundNo)}`}
      >
        {shown.map((item, index) => (
          <li key={item.id} className="space-y-1">
            <SampleMediaPreview
              orderId={orderId}
              roundId={round.id}
              media={item}
              onOpen={() => setSelected(index)}
            />
            <Button
              type="button"
              variant="link"
              size="sm"
              className="max-w-32 truncate"
              aria-label={`${S.view} ${item.fileName}`}
              onClick={() => setSelected(index)}
            >
              {item.fileName}
            </Button>
          </li>
        ))}
      </ul>
      {media && selected !== null && (
        <FormDialog
          open
          onOpenChange={(open) => !open && setSelected(null)}
          className="sm:max-w-3xl"
        >
          <div className="space-y-3 p-(--card-pad)">
            <DialogTitle>{media.fileName}</DialogTitle>
            <DialogDescription>
              {S.round(round.roundNo)} · {selected + 1}/{shown.length}
            </DialogDescription>
            <SampleMediaPreview
              key={media.id}
              orderId={orderId}
              roundId={round.id}
              media={media}
              full
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={selected === 0}
                onClick={() => setSelected(selected - 1)}
              >
                {S.galleryPrevious}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={selected === shown.length - 1}
                onClick={() => setSelected(selected + 1)}
              >
                {S.galleryNext}
              </Button>
              <Button type="button" variant="outline" onClick={() => setSelected(null)}>
                {S.galleryClose}
              </Button>
            </div>
          </div>
        </FormDialog>
      )}
    </>
  );
}
