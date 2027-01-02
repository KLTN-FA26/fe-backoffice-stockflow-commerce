"use client";

import { useEffect, useMemo, useState } from "react";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { cn } from "cn";
import { Alert } from "@/components/shared/Alert";

import { PRODUCT_KIND } from "../../model3d/model-types";
import { artworkLayer } from "./artwork-layer";
import { designViewTargets } from "./camera-views";
import { LidButton } from "./LidButton";
import { StageBoundary } from "./StageBoundary";
import { StageFrame } from "./StageFrame";
import { usePrintView } from "./use-print-view";
import { useStageCamera } from "./use-stage-camera";
import { hasWebGl } from "./webgl";

import type { Object3D } from "three";
import type { ReactNode } from "react";
import type { Artwork } from "../../artwork/read-artwork";
import type { MeasuredModel } from "../../model3d/model-types";

interface ArtworkStageProps {
  root: Object3D;
  artwork: Artwork;
  model: MeasuredModel;
  /** Where the customer's print choice puts the artwork (`print.layout`). */
  printLayout: string | null | undefined;
  fill: boolean;
  /** Shown instead when the browser cannot draw 3D, or stops drawing it. */
  unavailable: ReactNode;
}

function ArtworkScene({ root, artwork, model, printLayout, fill, unavailable }: ArtworkStageProps) {
  const [lost, setLost] = useState(false);
  const { request, framing, turn, isBox, canOpen, lidOpen, toggleLid } = useStageCamera(
    root,
    model,
  );
  const { source, pictures } = artwork;
  const parts = useMemo(
    () => source.printAreas.map((area) => ({ printAreaCode: area.code })),
    [source],
  );
  const layer = useMemo(() => artworkLayer(pictures), [pictures]);
  const view = usePrintView({
    root,
    parts,
    template: source,
    model,
    layer,
    enabled: !lost,
    lidOpen: !lost && lidOpen,
    stamp: "",
  });
  const failures = view?.failures;
  useEffect(() => {
    failures?.forEach(({ name, reason }) => console.warn(`Artwork failed for ${name}:`, reason));
  }, [failures]);

  if (lost) return unavailable;
  const codes = source.printAreas.map((area) => area.code);
  const kind = PRODUCT_KIND[model.kind];
  const targets = designViewTargets(kind, codes, printLayout);
  // A part the file does not have, or that could not be built: said, never left looking like an unprinted face.
  const missing = view
    ? source.printAreas.filter(({ code }) => !view.shown.some((shown) => shown.code === code))
    : [];
  return (
    <div className={cn("flex flex-col gap-3", fill && "min-h-0 flex-1")}>
      <StageFrame
        root={root}
        view={view}
        framing={framing}
        // A bag or a box opens on its front, whichever of its faces is printed first.
        start={kind === "cup" ? targets[0]?.direction : undefined}
        request={request}
        targets={targets}
        label={LABELS.canvas}
        controlsBelow={isBox}
        fill={fill}
        onTurn={turn}
        onLost={() => setLost(true)}
      >
        {canOpen && (
          <div className="absolute top-2 right-2">
            <LidButton open={lidOpen} onToggle={toggleLid} />
          </div>
        )}
      </StageFrame>
      {missing.map(({ code, name }) => (
        <div role="alert" key={code}>
          <Alert tone="warning">{LABELS.partFailed(name)}</Alert>
        </div>
      ))}
    </div>
  );
}

/** The customer's artwork on the product's 3D model, turned by hand or to a side (kltn-docs 12 §4.4 step 13). */
export function ArtworkStage(props: ArtworkStageProps) {
  const [webGl] = useState(hasWebGl);
  if (!webGl) return props.unavailable;
  return (
    <StageBoundary fallback={props.unavailable}>
      <ArtworkScene {...props} />
    </StageBoundary>
  );
}
