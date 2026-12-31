"use client";

import { useState } from "react";
import { Box } from "lucide-react";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { DesignFiles } from "@/features/design-review";
import { DesignArtworkDialog } from "@/features/product-design";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";

import { CustomerDesignArtwork } from "./CustomerDesignArtwork";
import { useSkuDesign } from "./use-sku-design";

import type { CustomerSkuItem } from "@/features/customer-sku";

/** Nút "Xem 2D / 3D" dưới ảnh nhỏ của bản đã duyệt: phần dựng hình chỉ tải khi bấm. */
export function SkuDesignViewer({ item }: { item: CustomerSkuItem }) {
  const state = useSkuDesign(item);
  const [open, setOpen] = useState(false);
  if (state.status === "notMine")
    return <p className="text-ink-tertiary w-32 text-xs">{LABELS.sku.notMine}</p>;
  if (state.status !== "ready") return null;
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Box aria-hidden className="size-3.5" />
        {LABELS.open}
      </Button>
      <DesignArtworkDialog
        open={open}
        title={item.name}
        description={item.sku}
        onClose={() => setOpen(false)}
      >
        <CustomerDesignArtwork design={state.design} refresh={state.refresh} fill />
      </DesignArtworkDialog>
    </>
  );
}

/** Khối "File thiết kế" của SKU khách: các file của bản đã duyệt, chỉ xem và tải (docs 01 §4.8). */
export function SkuDesignFiles({ item }: { item: CustomerSkuItem }) {
  const state = useSkuDesign(item);
  switch (state.status) {
    case "loading":
      return <Skeleton className="mt-5 h-40 w-full" />;
    case "failed":
      return (
        <p role="alert" className="text-ink-tertiary mt-5 flex items-center gap-2 text-sm">
          {LABELS.sku.filesFailed}
          <Button type="button" size="xs" variant="outline" onClick={state.retry}>
            {LABELS.retry}
          </Button>
        </p>
      );
    case "ready":
      return (
        <div className="mt-5">
          <DesignFiles designId={state.design.id} title={LABELS.sku.files} />
        </div>
      );
    default:
      return null;
  }
}
