"use client";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

import { PrintModelCanvas } from "./PrintModelCanvas";

import type { Object3D } from "three";
import type { ReactNode } from "react";
import type { Framing, Vec3, ViewTarget } from "./camera-views";
import type { TurnRequest } from "./CameraRig";
import type { PrintView } from "./print-view";

/**
 * The box the 3D scene is seen in: the canvas, what is set over its top edge (`children`), and the turn controls over its
 * bottom edge, so they read as part of the view. Those of a box, one for each of six faces, take several rows: the model
 * stands above them (`controlsBelow`).
 */
export function StageFrame({
  root,
  view,
  framing,
  start,
  request,
  targets,
  label,
  controlsBelow,
  fill = false,
  onTurn,
  onLost,
  children,
}: {
  root: Object3D;
  view: PrintView | null;
  framing: Framing;
  /** The side the view opens on; the front of the product when not given. */
  start?: Vec3;
  request: TurnRequest | null;
  targets: readonly ViewTarget[];
  /** What the canvas shows, for a person who does not see it. */
  label: string;
  controlsBelow: boolean;
  /** Fill the height of the place it is put in, instead of the fixed stage height. */
  fill?: boolean;
  onTurn: (direction: Vec3) => void;
  onLost: () => void;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-border-default bg-bg-subtle relative overflow-hidden rounded-[var(--card-radius)] border",
        controlsBelow && "flex flex-col",
        fill ? "min-h-96 flex-1" : "h-112",
      )}
    >
      <div
        role="group"
        aria-label={label}
        className={controlsBelow ? "relative min-h-0 flex-1" : "absolute inset-0"}
      >
        <PrintModelCanvas
          root={root}
          view={view}
          framing={framing}
          start={start}
          request={request}
          onLost={onLost}
        />
      </div>
      {children}
      <div
        role="group"
        aria-label={LABELS.turnGroup}
        className={cn(
          "flex flex-wrap justify-center gap-2",
          controlsBelow ? "p-2" : "absolute inset-x-2 bottom-2",
        )}
      >
        {targets.map((target) => (
          <Button
            key={target.id}
            type="button"
            variant="outline"
            size="sm"
            className="bg-bg-surface/90 backdrop-blur-sm"
            onClick={() => onTurn(target.direction)}
          >
            {target.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
