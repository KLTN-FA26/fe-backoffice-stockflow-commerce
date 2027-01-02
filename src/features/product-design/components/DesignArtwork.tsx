"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Maximize2 } from "lucide-react";

import { DESIGN_ARTWORK_LABELS as LABELS } from "@/constants/labels-design-artwork";
import { cn } from "cn";
import { Alert } from "@/components/shared/Alert";
import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";
import { Button } from "@/components/ui/button";

import { useArtworkSource } from "../artwork/use-artwork-source";
import { ArtworkSkeleton } from "./ArtworkSkeleton";
import { LazyArtworkView } from "./LazyArtworkView";

import type { ReactNode } from "react";
import type { ArtworkRequest } from "../artwork/use-artwork-source";

const VIEWS = ["model", "sheets", "picture"] as const;
type View = (typeof VIEWS)[number];

const TABS = VIEWS.map((value) => ({ value, label: LABELS.tabs[value] }));
const NOTES: Partial<Record<View, string>> = {
  model: LABELS.modelNote,
  sheets: LABELS.sheetsNote,
};

export interface DesignArtworkProps extends ArtworkRequest {
  /** Where the customer's print choice puts the artwork (`print.layout`). */
  printLayout?: string | null;
  /** The picture the customer sent, in the size of the place: `fill` takes all the height left. */
  picture: (size: "stage" | "fill") => ReactNode;
  /** Fill the height of the place it is put in (a dialog), which must be a flex column. */
  fill?: boolean;
  /** Offered as "Xem lớn". */
  onEnlarge?: () => void;
}

/**
 * A customer's design in 3D, flat, and as the picture they sent (kltn-docs 12 §4.4 step 13). Where the first two cannot
 * be drawn, the picture stands alone with the reason: a design can always be looked at. The chosen view is in the URL, so
 * it holds from one design to the next and between the page and the large view.
 */
export function DesignArtwork({
  printLayout,
  picture,
  fill = false,
  onEnlarge,
  ...request
}: DesignArtworkProps) {
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("model"));
  const state = useArtworkSource(request);
  const size = fill ? "fill" : "stage";
  const column = cn("flex flex-col gap-3", fill && "min-h-0 flex-1");

  if (state.status === "unavailable")
    return (
      <div className={column}>
        <Alert tone={state.reason === "outdated" ? "warning" : "info"}>
          <span role="status">{LABELS.unavailable[state.reason]}</span>
        </Alert>
        {state.retry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={state.retry}
          >
            {LABELS.retry}
          </Button>
        )}
        {picture(size)}
      </div>
    );

  const prefix = fill ? "design-view-large" : "design-view";
  const note = NOTES[view];
  return (
    <div className={column}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageTabs
          inline
          tabs={TABS}
          value={view}
          onChange={(next) => void setView(next)}
          idPrefix={prefix}
          ariaLabel={LABELS.tabList}
        />
        {onEnlarge && (
          <Button type="button" variant="outline" size="sm" onClick={onEnlarge}>
            <Maximize2 aria-hidden className="size-3.5" />
            {LABELS.enlarge}
          </Button>
        )}
      </div>
      <PageTabPanel idPrefix={prefix} value={view} className={column}>
        {view === "picture" ? (
          picture(size)
        ) : state.status === "loading" ? (
          <ArtworkSkeleton />
        ) : (
          <LazyArtworkView
            // Another design is another view: its model, its camera, its pictures.
            key={request.designId}
            mode={view}
            artwork={state.artwork}
            model={state.model}
            printLayout={printLayout}
            modelUrl={state.modelUrl}
            picture={picture(size)}
            fill={fill}
          />
        )}
        {note && <p className="text-ink-tertiary text-xs">{note}</p>}
      </PageTabPanel>
    </div>
  );
}
