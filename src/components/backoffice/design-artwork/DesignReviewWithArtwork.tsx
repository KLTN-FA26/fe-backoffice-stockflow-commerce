"use client";

import { useState } from "react";

import { DesignReviewDetail } from "@/features/design-review";
import { DesignArtworkDialog } from "@/features/product-design";

import { CustomerDesignArtwork } from "./CustomerDesignArtwork";

import type { Design } from "@/features/design-review";

function PageArtwork({ design, refresh }: { design: Design; refresh: () => void }) {
  const [large, setLarge] = useState(false);
  return (
    <>
      {large ? (
        // Một trình duyệt chỉ giữ được ít khung WebGL: khung trên trang nhường chỗ cho bản xem lớn, giữ nguyên chiều cao.
        <div aria-hidden className="h-112" />
      ) : (
        <CustomerDesignArtwork design={design} refresh={refresh} onEnlarge={() => setLarge(true)} />
      )}
      <DesignArtworkDialog open={large} title={design.name} onClose={() => setLarge(false)}>
        <CustomerDesignArtwork design={design} refresh={refresh} fill />
      </DesignArtworkDialog>
    </>
  );
}

/** Trang duyệt một thiết kế, ghép bản xem 2D / 3D của module cấu hình in vào khối "Xem trước". */
export function DesignReviewWithArtwork({ id }: { id: string }) {
  return (
    <DesignReviewDetail
      id={id}
      artworkOf={(design, refresh) => <PageArtwork design={design} refresh={refresh} />}
    />
  );
}
