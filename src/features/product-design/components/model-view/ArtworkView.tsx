"use client";

import { useMemo, useState } from "react";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { cn } from "cn";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import { paperColours } from "../../model3d/paper";
import { ArtworkSkeleton } from "../ArtworkSkeleton";
import { useGlbTree } from "../use-glb-tree";
import { ArtworkSheets } from "./ArtworkSheets";
import { ArtworkStage } from "./ArtworkStage";
import { useThemeStamp } from "./use-theme-stamp";

import type { ReactNode } from "react";
import type { Artwork } from "../../artwork/read-artwork";
import type { MeasuredModel } from "../../model3d/model-types";
import type { StoredGlbLoader } from "../use-glb-tree";

/**
 * A customer's design in 3D (`mode: "model"`) or flat (`"sheets"`), from the pictures of its file. The `.glb` is loaded
 * once for both: the model of the first, the stock's colours of the second (which does not wait for them).
 */
export function ArtworkView({
  mode,
  artwork,
  model,
  printLayout,
  modelUrl,
  picture,
  fill = false,
  loadModel,
}: {
  mode: "model" | "sheets";
  artwork: Artwork;
  model: MeasuredModel;
  /** Where the customer's print choice puts the artwork (`print.layout`): the 3D opens on a printed side. */
  printLayout?: string | null;
  /** A link to the product's `.glb`; `null` when it has none. */
  modelUrl: string | null;
  /** The picture the customer sent, shown where the 3D cannot be. */
  picture: ReactNode;
  /** Fill the height of the place it is put in. */
  fill?: boolean;
  loadModel?: StoredGlbLoader;
}) {
  const stamp = useThemeStamp();
  const [attempt, setAttempt] = useState(0);
  const phase = useGlbTree(String(attempt), modelUrl, loadModel);
  const root = phase.status === "done" ? phase.root : null;
  const papers = useMemo(() => (root ? paperColours(root) : {}), [root]);

  if (mode === "sheets")
    return <ArtworkSheets artwork={artwork} papers={papers} stamp={stamp} large={fill} />;

  const instead = (reason: string, action?: ReactNode) => (
    <div className={cn("flex flex-col gap-3", fill && "min-h-0 flex-1")}>
      <Alert tone="info">
        <span role="status">{reason}</span>
      </Alert>
      {action}
      {picture}
    </div>
  );
  if (modelUrl === null) return instead(LABELS.noModel);
  if (phase.status === "failed")
    return instead(
      LABELS.modelFailed,
      <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
        {LABELS.retry}
      </Button>,
    );
  if (root === null) return <ArtworkSkeleton label={LABELS.modelLoading} />;
  return (
    <ArtworkStage
      root={root}
      artwork={artwork}
      model={model}
      printLayout={printLayout}
      fill={fill}
      unavailable={instead(LABELS.noWebGl)}
    />
  );
}
