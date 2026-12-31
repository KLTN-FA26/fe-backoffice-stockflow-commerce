"use client";

import { ReviewRoundDetail } from "@/features/design-review";
import { DesignArtworkDialog } from "@/features/product-design";

import { CustomerDesignArtwork } from "./CustomerDesignArtwork";

import type { RoundArtworkOf } from "@/features/design-review";

/** Hộp xem 2D / 3D của một bản trong vòng, đi trước / sau giữa các bản mà không đóng hộp. */
const roundArtwork: RoundArtworkOf = ({ designs, current, onChange, refresh }) => (
  <DesignArtworkDialog
    open={current !== null}
    title={current?.name ?? ""}
    description={[current?.productName, current?.variantName].filter(Boolean).join(" · ")}
    steps={{
      index: designs.findIndex(({ id }) => id === current?.id),
      count: designs.length,
      onGo: (index) => onChange(designs[index]?.id ?? null),
    }}
    onClose={() => onChange(null)}
  >
    {current && <CustomerDesignArtwork key={current.id} design={current} refresh={refresh} fill />}
  </DesignArtworkDialog>
);

/** Trang vòng duyệt: bấm ảnh của một bản mở 2D / 3D ngay trên trang (docs 12 §4.4 bước 13). */
export function ReviewRoundWithArtwork({ roundId }: { roundId: string }) {
  return <ReviewRoundDetail roundId={roundId} artworkOf={roundArtwork} />;
}
