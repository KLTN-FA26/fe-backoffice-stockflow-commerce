"use client";

/**
 * The 3D view (`model-view/PrintModelView`), loaded on demand (`next/dynamic`, not on the server): three.js and
 * react-three-fiber stay out of the page's first load until there is a model to show. Shared by the edit mode (the file
 * just chosen) and the view mode (the stored file).
 */
import dynamic from "next/dynamic";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { Skeleton } from "@/components/shared/Skeleton";

export const LazyPrintModelView = dynamic(
  () => import("./model-view/PrintModelView").then((module) => module.PrintModelView),
  {
    ssr: false,
    loading: () => <Skeleton role="status" aria-label={LABELS.loading} className="h-112 w-full" />,
  },
);
