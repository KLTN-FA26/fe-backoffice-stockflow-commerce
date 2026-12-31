"use client";

import { useEffect, useState } from "react";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { cn } from "cn";
import { Alert } from "@/components/shared/Alert";

import { PRODUCT_KIND } from "../../model3d/model-types";
import { printAreaName } from "../../model3d/print-area-name";
import { viewTargets } from "./camera-views";
import { StageFrame } from "./StageFrame";
import { StageSwitches } from "./StageSwitches";
import { usePrintView } from "./use-print-view";
import { useStageCamera } from "./use-stage-camera";

import type { ModelStageProps } from "./ModelStage";

/** The view is gone (a lost context, or a throw while building it): what happened and how to get it back. */
export const stoppedAlert = (
  <div role="alert">
    <Alert tone="warning" title={LABELS.stoppedTitle}>
      {LABELS.stoppedText}
    </Alert>
  </div>
);

/**
 * Everything that needs WebGL or builds on it, so that `StageBoundary` catches a throw from any of it: the grid meshes
 * (built by an effect), the canvas and the turn controls. A lost context ends the view: nothing is built any more and
 * what was added is taken away (`usePrintView`), until another file (a new `root`) mounts a new scene.
 */
export function StageScene({ root, parts, template, model, stamp, fill = false }: ModelStageProps) {
  const [lost, setLost] = useState(false);
  // Off: the file's own print mesh shows, in its own material (kraft, PET…), which the white grid covers.
  const [showGrid, setShowGrid] = useState(true);
  const { request, framing, turn, isBox, canOpen, lidOpen, toggleLid } = useStageCamera(
    root,
    model,
  );
  const view = usePrintView({
    root,
    parts,
    template,
    model,
    enabled: !lost && showGrid,
    lidOpen: !lost && lidOpen,
    stamp,
  });
  const kind = PRODUCT_KIND[model.kind];
  const failures = view?.failures;
  useEffect(() => {
    // The raw reason is English, from three.js or the geometry code: for the console, not for the person.
    failures?.forEach(({ name, reason }) => console.warn(`Print grid failed for ${name}:`, reason));
  }, [failures]);

  if (lost) return stoppedAlert;
  return (
    <div className={cn("flex flex-col gap-3", fill && "h-full")}>
      <StageFrame
        root={root}
        view={view}
        framing={framing}
        request={request}
        targets={viewTargets(
          kind,
          template.printAreas.map((area) => area.code),
        )}
        label={LABELS.canvas}
        controlsBelow={isBox}
        fill={fill}
        onTurn={turn}
        onLost={() => setLost(true)}
      >
        <StageSwitches
          showGrid={showGrid}
          onGrid={() => setShowGrid((shown) => !shown)}
          canOpen={canOpen}
          lidOpen={lidOpen}
          onLid={toggleLid}
        />
      </StageFrame>
      {failures?.map(({ code, name }) => (
        <div role="alert" key={code}>
          <Alert
            tone="danger"
            title={LABELS.failureTitle(`${printAreaName(code, kind)} (${name})`)}
          >
            {LABELS.failureText}
          </Alert>
        </div>
      ))}
    </div>
  );
}
