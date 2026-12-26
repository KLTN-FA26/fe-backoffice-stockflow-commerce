"use client";

import { useEffect, useMemo, useState } from "react";
import { Box3 } from "three";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { cn } from "cn";
import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import { findLid } from "../../model3d/lid";
import { PRODUCT_KIND } from "../../model3d/model-types";
import { printAreaName } from "../../model3d/print-area-name";
import { boxBounds, framingOf, OPEN_BOX_DIRECTION, viewTargets } from "./camera-views";
import { PrintModelCanvas } from "./PrintModelCanvas";
import { StageSwitches } from "./StageSwitches";
import { usePrintView } from "./use-print-view";

import type { Vec3 } from "./camera-views";
import type { TurnRequest } from "./CameraRig";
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
  const [request, setRequest] = useState<TurnRequest | null>(null);
  // Off: the file's own print mesh shows, in its own material (kraft, PET…), which the white grid covers.
  const [showGrid, setShowGrid] = useState(true);
  const [lidOpen, setLidOpen] = useState(false);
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
  const box = model.kind === "parametric-box" ? model : null;
  const canOpen = useMemo(() => box !== null && findLid(root) !== null, [box, root]);
  const framing = useMemo(() => {
    if (box) return framingOf(boxBounds(box, lidOpen));
    root.updateMatrixWorld(true);
    return framingOf(new Box3().setFromObject(root));
  }, [root, box, lidOpen]);
  const targets = viewTargets(
    kind,
    template.printAreas.map((area) => area.code),
  );
  const turn = (direction: Vec3) =>
    setRequest((current) => ({ direction, nonce: (current?.nonce ?? 0) + 1 }));
  const toggleLid = () => {
    // Opened, the camera goes where the inside shows; closed, it stays on the side it was last sent to.
    if (!lidOpen) turn(OPEN_BOX_DIRECTION);
    setLidOpen(!lidOpen);
  };
  const failures = view?.failures;
  useEffect(() => {
    // The raw reason is English, from three.js or the geometry code: for the console, not for the person.
    failures?.forEach(({ name, reason }) => console.warn(`Print grid failed for ${name}:`, reason));
  }, [failures]);

  if (lost) return stoppedAlert;
  return (
    <div className={cn("flex flex-col gap-3", fill && "h-full")}>
      {/*
        The turn controls sit inside the stage, over its bottom edge, so they read as part of the 3D view. Those of a
        box, one for each of six faces, take several rows: the model stands above them.
      */}
      <div
        className={cn(
          "border-border-default bg-bg-subtle relative overflow-hidden rounded-[var(--card-radius)] border",
          box && "flex flex-col",
          fill ? "min-h-96 flex-1" : "h-112",
        )}
      >
        <div
          role="group"
          aria-label={LABELS.canvas}
          className={box ? "relative min-h-0 flex-1" : "absolute inset-0"}
        >
          <PrintModelCanvas
            root={root}
            view={view}
            framing={framing}
            request={request}
            onLost={() => setLost(true)}
          />
        </div>
        <StageSwitches
          showGrid={showGrid}
          onGrid={() => setShowGrid((shown) => !shown)}
          canOpen={canOpen}
          lidOpen={lidOpen}
          onLid={toggleLid}
        />
        <div
          role="group"
          aria-label={LABELS.turnGroup}
          className={cn(
            "flex flex-wrap justify-center gap-2",
            box ? "p-2" : "absolute inset-x-2 bottom-2",
          )}
        >
          {targets.map((target) => (
            <Button
              key={target.id}
              type="button"
              variant="outline"
              size="sm"
              className="bg-bg-surface/90 backdrop-blur-sm"
              onClick={() => turn(target.direction)}
            >
              {target.label}
            </Button>
          ))}
        </div>
      </div>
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
