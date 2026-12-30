"use client";

/**
 * The 2D and 3D of a customer's design (`model-view/ArtworkView`), loaded on demand like `LazyPrintModelView`: three.js
 * and react-three-fiber stay out of a page's first load until a design is opened.
 */
import dynamic from "next/dynamic";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { Skeleton } from "@/components/shared/Skeleton";

export const LazyArtworkView = dynamic(
  () => import("./model-view/ArtworkView").then((module) => module.ArtworkView),
  {
    ssr: false,
    loading: () => <Skeleton role="status" aria-label={LABELS.loading} className="h-112 w-full" />,
  },
);
